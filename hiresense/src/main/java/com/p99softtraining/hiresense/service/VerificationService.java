package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.enums.*;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class VerificationService {
    private final SecurityService security;
    private final PermissionService permissions;
    private final HiringDriveRepository drives;
    private final BgvService cases;
    private final JdbcTemplate jdbc;
    private final ActivityLogService log;

    public record Preview(int eligible,int existing) {}
    public record Batch(boolean includeRejected, int expected, Set<BgvCheckType> types) {}
    public record FileData(String extension, byte[] bytes) {}

    private UUID authorize(UUID drive,Permission permission) {
        permissions.requirePermission(security.getCurrentUser(),permission);
        UUID company = security.getCurrentUserCompany().getId();
        drives.findById(drive).filter(d -> company.equals(d.getCompany().getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found."));
        return company;
    }

    @Transactional(readOnly=true)
    public Preview preview(UUID drive,boolean includeRejected) {
        UUID company = authorize(drive,Permission.BGV_MANAGE);
        return jdbc.queryForObject("""
                select count(*) - count(b.id), count(b.id) from candidates c
                join hiring_drives d on d.id=c.hiring_drive_id
                left join bgv_cases b on b.candidate_id=c.id and b.hiring_drive_id=d.id
                where d.id=? and d.company_id=? and (? or c.status <> 'REJECTED')
                """,(rs,i)->new Preview(rs.getInt(1),rs.getInt(2)),drive,company,includeRejected);
    }

    @Transactional
    public int start(UUID drive,Batch batch) {
        UUID company = authorize(drive,Permission.BGV_MANAGE);
        var types = batch.types();
        if (types == null || types.isEmpty() || !EnumSet.of(BgvCheckType.EDUCATION,BgvCheckType.IDENTITY_KYC,
                BgvCheckType.EMPLOYMENT_HISTORY,BgvCheckType.ADDRESS_VERIFICATION).containsAll(types))
            throw new IllegalArgumentException("Choose the documents you need.");
        // One statement creates checks only for new cases, including on concurrent requests.
        int inserted = jdbc.update("""
                with opened as (
                    insert into bgv_cases (company_id,hiring_drive_id,candidate_id)
                    select d.company_id,d.id,c.id from candidates c join hiring_drives d on d.id=c.hiring_drive_id
                    where d.id=? and d.company_id=? and (? or c.status <> 'REJECTED') order by c.id
                    on conflict (hiring_drive_id,candidate_id) do nothing returning id
                )
                insert into bgv_checks (bgv_case_id,check_type,label)
                select o.id,k.kind,k.label from opened o cross join (values
                    ('EDUCATION','Education certificate',?),
                    ('IDENTITY_KYC','Proof of identity',?),
                    ('EMPLOYMENT_HISTORY','Proof of employment',?),
                    ('ADDRESS_VERIFICATION','Proof of address',?)
                ) as k(kind,label,requested) where k.requested
                """,drive,company,batch.includeRejected(),types.contains(BgvCheckType.EDUCATION),
                types.contains(BgvCheckType.IDENTITY_KYC),types.contains(BgvCheckType.EMPLOYMENT_HISTORY),
                types.contains(BgvCheckType.ADDRESS_VERIFICATION));
        int opened = inserted/types.size();
        if (opened != batch.expected()) throw new IllegalStateException("The candidate list changed. Close this window and review the new count.");
        if (opened > 0) log.record(security.getCurrentUserCompany(),security.getCurrentUser(),"BGV","BGV_REQUESTED",
                "HIRING_DRIVE",drive.toString(),"Requested documents from " + opened + " candidates. " + types,null);
        return opened;
    }

    @Transactional
    public Map<String,Object> upload(UUID check,MultipartFile file,String notes) throws IOException {
        if (file.isEmpty() || file.getSize() > 5242880) throw new IllegalArgumentException("Choose a PDF or DOCX file up to 5 MB.");
        String name = Objects.toString(file.getOriginalFilename(),"").toLowerCase(Locale.ROOT);
        byte[] data = file.getBytes();
        String extension;
        if (name.endsWith(".pdf") && new String(data,0,Math.min(5,data.length),java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) extension="pdf";
        else if (name.endsWith(".docx") && data.length > 4 && data[0]==80 && data[1]==75 && data[2]==3 && data[3]==4) extension="docx";
        else throw new IllegalArgumentException("Choose a PDF or Word document (.docx).");
        int owned = jdbc.queryForList("""
                select k.id from bgv_checks k join bgv_cases b on b.id=k.bgv_case_id
                join candidates c on c.id=b.candidate_id where k.id=? and lower(c.email)=lower(?) for update of k
                """,UUID.class,check,security.getCurrentUser().getEmail()).size();
        if (owned != 1) throw new AccessDeniedException("This request is unavailable.");
        jdbc.update("""
                insert into verification_files (check_id,extension,content) values (?,?,?)
                on conflict (check_id) do update set extension=excluded.extension,content=excluded.content
                """,check,extension,data);
        return cases.submitCandidateCheck(check,"private:"+check,notes);
    }

    @Transactional(readOnly=true)
    public FileData download(UUID drive,UUID check) {
        UUID company = authorize(drive,Permission.BGV_VIEW);
        return jdbc.query("""
                select f.extension,f.content from verification_files f join bgv_checks k on f.check_id=k.id
                join bgv_cases b on b.id=k.bgv_case_id where k.id=? and b.company_id=? and b.hiring_drive_id=?
                """,(rs,i)->new FileData(rs.getString(1),rs.getBytes(2)),check,company,drive)
                .stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Document not found."));
    }
}
