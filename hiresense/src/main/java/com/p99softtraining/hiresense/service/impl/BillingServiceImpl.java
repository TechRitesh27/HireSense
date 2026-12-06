package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.dto.request.AssignPackRequest;
import com.p99softtraining.hiresense.dto.request.CreateSubscriptionPackRequest;
import com.p99softtraining.hiresense.dto.request.VerifyTestPaymentRequest;
import com.p99softtraining.hiresense.dto.response.CompanyBillingDashboardResponse;
import com.p99softtraining.hiresense.dto.response.SubscriptionPackResponse;
import com.p99softtraining.hiresense.dto.response.SuperAdminDashboardResponse;
import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.CreditTransactionType;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.enums.InvoiceStatus;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.*;
import com.p99softtraining.hiresense.service.BillingService;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.Year;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BillingServiceImpl implements BillingService {

    private final SubscriptionPackRepository packRepository;
    private final CreditTransactionRepository transactionRepository;
    private final InvoiceRepository invoiceRepository;
    private final CompanyRepository companyRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final InterviewSessionRepository sessionRepository;
    private final SecurityService securityService;

    @Override
    @Transactional(readOnly = true)
    public List<SubscriptionPackResponse> getPacks(boolean includeInactive) {
        List<SubscriptionPack> packs = includeInactive
                ? packRepository.findAllByOrderByPriceInrAsc()
                : packRepository.findByActiveTrueOrderByPriceInrAsc();
        return packs.stream().map(this::mapPack).toList();
    }

    @Override
    @Transactional
    public SubscriptionPackResponse createPack(CreateSubscriptionPackRequest request) {
        if (packRepository.existsByName(request.getName().trim())) {
            throw new ResourceAlreadyExistsException("A subscription pack with this name already exists.");
        }
        SubscriptionPack pack = new SubscriptionPack();
        pack.setName(request.getName().trim());
        pack.setDescription(request.getDescription());
        pack.setCredits(request.getCredits());
        pack.setPriceInr(request.getPriceInr());
        pack.setActive(true);
        return mapPack(packRepository.save(pack));
    }

    @Override
    @Transactional
    public SubscriptionPackResponse togglePackStatus(UUID packId) {
        SubscriptionPack pack = packRepository.findById(packId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription pack not found"));
        pack.setActive(!pack.isActive());
        return mapPack(packRepository.save(pack));
    }

    @Override
    @Transactional
    public CompanyBillingDashboardResponse.InvoiceItem assignPackToCompany(UUID companyId, AssignPackRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));
        SubscriptionPack pack = packRepository.findById(request.getPackId())
                .orElseThrow(() -> new ResourceNotFoundException("Subscription pack not found"));
        return applyPackToCompany(company, pack, CreditTransactionType.PURCHASE);
    }

    @Override
    @Transactional
    public CompanyBillingDashboardResponse.InvoiceItem subscribeCurrentCompany(AssignPackRequest request) {
        Company company = securityService.getCurrentUserCompany();
        SubscriptionPack pack = packRepository.findById(request.getPackId())
                .orElseThrow(() -> new ResourceNotFoundException("Subscription pack not found"));
        if (!pack.isActive()) {
            throw new IllegalStateException("This subscription pack is currently inactive.");
        }
        return applyPackToCompany(company, pack, CreditTransactionType.PURCHASE);
    }

    @Override
    @Transactional
    public CompanyBillingDashboardResponse.InvoiceItem createTestCheckoutOrder(AssignPackRequest request) {
        Company company = securityService.getCurrentUserCompany();
        SubscriptionPack pack = packRepository.findById(request.getPackId())
                .orElseThrow(() -> new ResourceNotFoundException("Subscription pack not found"));
        if (!pack.isActive()) {
            throw new IllegalStateException("This subscription pack is currently inactive.");
        }

        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(generateInvoiceNumber());
        invoice.setCompany(company);
        invoice.setSubscriptionPack(pack);
        invoice.setPackName(pack.getName());
        invoice.setCreditsAdded(pack.getCredits());
        invoice.setAmountInr(pack.getPriceInr());
        invoice.setStatus(InvoiceStatus.PENDING);
        invoice.setIssuedAt(LocalDateTime.now());
        invoice.setPaymentGateway("TEST_GATEWAY");
        invoice.setPaymentOrderId("order_test_" + UUID.randomUUID().toString().substring(0, 12));

        return mapInvoice(invoiceRepository.save(invoice));
    }

    @Override
    @Transactional
    public CompanyBillingDashboardResponse.InvoiceItem verifyTestCheckoutPayment(VerifyTestPaymentRequest request) {
        Company company = securityService.getCurrentUserCompany();
        Invoice invoice = invoiceRepository.findById(request.getInvoiceId())
                .orElseThrow(() -> new ResourceNotFoundException("Invoice not found"));

        if (!invoice.getCompany().getId().equals(company.getId())) {
            throw new ResourceNotFoundException("Invoice not found");
        }
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            return mapInvoice(invoice);
        }
        if (invoice.getStatus() != InvoiceStatus.PENDING) {
            throw new IllegalStateException("Invoice is no longer pending payment.");
        }

        invoice.setPaymentMethod(request.getPaymentMethod());
        if (!request.isSimulateSuccess()) {
            invoice.setStatus(InvoiceStatus.VOID);
            invoiceRepository.save(invoice);
            throw new IllegalStateException("Test payment declined by simulated bank gateway. Invoice marked VOID.");
        }

        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaymentId("pay_test_" + UUID.randomUUID().toString().substring(0, 12));
        Invoice savedInvoice = invoiceRepository.save(invoice);

        int current = company.getCreditBalance() != null ? company.getCreditBalance() : 0;
        int nextBalance = current + savedInvoice.getCreditsAdded();
        company.setCreditBalance(nextBalance);
        companyRepository.save(company);

        CreditTransaction tx = new CreditTransaction();
        tx.setCompany(company);
        tx.setType(CreditTransactionType.PURCHASE);
        tx.setCreditsDelta(savedInvoice.getCreditsAdded());
        tx.setBalanceAfter(nextBalance);
        tx.setDescription("Test Payment (" + request.getPaymentMethod() + ") for " + savedInvoice.getPackName()
                + " [Order: " + savedInvoice.getPaymentOrderId() + "]");
        transactionRepository.save(tx);

        return mapInvoice(savedInvoice);
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyBillingDashboardResponse getCompanyDashboard() {
        Company company = securityService.getCurrentUserCompany();
        UUID companyId = company.getId();

        List<Invoice> invoices = invoiceRepository.findByCompanyIdOrderByIssuedAtDesc(companyId);
        List<CreditTransaction> transactions = transactionRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<HiringDrive> drives = hiringDriveRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);

        int purchased = transactions.stream()
                .filter(t -> t.getCreditsDelta() > 0)
                .mapToInt(CreditTransaction::getCreditsDelta)
                .sum();

        int used = transactions.stream()
                .filter(t -> t.getCreditsDelta() < 0)
                .mapToInt(t -> Math.abs(t.getCreditsDelta()))
                .sum();

        double spent = invoices.stream()
                .filter(i -> i.getStatus() == InvoiceStatus.PAID)
                .mapToDouble(Invoice::getAmountInr)
                .sum();

        Map<String, Integer> drivesByStatus = new LinkedHashMap<>();
        int activeDrives = 0;
        int totalCandidates = 0;
        int completedSessions = 0;
        Map<String, Integer> candidatesByStatus = new LinkedHashMap<>();

        for (HiringDrive d : drives) {
            drivesByStatus.merge(d.getStatus().name(), 1, Integer::sum);
            if (d.getStatus() == HiringDriveStatus.ACTIVE) activeDrives++;

            List<Candidate> driveCandidates = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(d.getId());
            totalCandidates += driveCandidates.size();
            for (Candidate c : driveCandidates) {
                candidatesByStatus.merge(c.getStatus().name(), 1, Integer::sum);
            }

            completedSessions += (int) sessionRepository.findByInterviewRound_HiringDriveId(d.getId())
                    .stream()
                    .filter(s -> s.getStatus() == SessionStatus.COMPLETED)
                    .count();
        }

        return CompanyBillingDashboardResponse.builder()
                .companyId(company.getId())
                .companyName(company.getName())
                .creditBalance(company.getCreditBalance() != null ? company.getCreditBalance() : 0)
                .totalCreditsPurchased(purchased)
                .totalCreditsUsed(used)
                .totalSpentInr(spent)
                .totalDrives(drives.size())
                .activeDrives(activeDrives)
                .totalCandidates(totalCandidates)
                .completedSessions(completedSessions)
                .drivesByStatus(drivesByStatus)
                .candidatesByStatus(candidatesByStatus)
                .invoices(invoices.stream().map(this::mapInvoice).toList())
                .transactions(transactions.stream().map(this::mapTransaction).toList())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public SuperAdminDashboardResponse getSuperAdminDashboard() {
        List<Company> companies = companyRepository.findAllByOrderByCreatedAtDesc();
        List<HiringDrive> allDrives = hiringDriveRepository.findAll();
        List<Candidate> allCandidates = candidateRepository.findAll();
        List<Invoice> allInvoices = invoiceRepository.findAllByOrderByIssuedAtDesc();
        List<CreditTransaction> allTxs = transactionRepository.findAllByOrderByCreatedAtDesc();
        List<SubscriptionPack> packs = packRepository.findAllByOrderByPriceInrAsc();

        double totalRevenue = allInvoices.stream()
                .filter(i -> i.getStatus() == InvoiceStatus.PAID)
                .mapToDouble(Invoice::getAmountInr)
                .sum();

        int totalIssued = allTxs.stream()
                .filter(t -> t.getCreditsDelta() > 0)
                .mapToInt(CreditTransaction::getCreditsDelta)
                .sum();

        int totalUsed = allTxs.stream()
                .filter(t -> t.getCreditsDelta() < 0)
                .mapToInt(t -> Math.abs(t.getCreditsDelta()))
                .sum();

        Map<String, Double> revenueByPack = new LinkedHashMap<>();
        for (Invoice inv : allInvoices) {
            if (inv.getStatus() == InvoiceStatus.PAID) {
                revenueByPack.merge(inv.getPackName(), inv.getAmountInr(), Double::sum);
            }
        }

        Map<String, Integer> drivesByStatus = new LinkedHashMap<>();
        Map<UUID, Integer> driveCountByCompany = new HashMap<>();
        Map<UUID, Integer> candidateCountByCompany = new HashMap<>();
        Map<UUID, UUID> driveToCompany = new HashMap<>();

        for (HiringDrive d : allDrives) {
            drivesByStatus.merge(d.getStatus().name(), 1, Integer::sum);
            UUID cid = d.getCompany().getId();
            driveCountByCompany.merge(cid, 1, Integer::sum);
            driveToCompany.put(d.getId(), cid);
        }

        for (Candidate c : allCandidates) {
            UUID cid = driveToCompany.get(c.getHiringDrive().getId());
            if (cid != null) {
                candidateCountByCompany.merge(cid, 1, Integer::sum);
            }
        }

        Map<UUID, Double> spendByCompany = new HashMap<>();
        for (Invoice inv : allInvoices) {
            if (inv.getStatus() == InvoiceStatus.PAID) {
                spendByCompany.merge(inv.getCompany().getId(), inv.getAmountInr(), Double::sum);
            }
        }

        List<SuperAdminDashboardResponse.CompanyUsageItem> companyUsage = companies.stream()
                .map(c -> SuperAdminDashboardResponse.CompanyUsageItem.builder()
                        .companyId(c.getId())
                        .companyName(c.getName())
                        .email(c.getEmail())
                        .creditBalance(c.getCreditBalance() != null ? c.getCreditBalance() : 0)
                        .totalDrives(driveCountByCompany.getOrDefault(c.getId(), 0))
                        .totalCandidates(candidateCountByCompany.getOrDefault(c.getId(), 0))
                        .totalSpentInr(spendByCompany.getOrDefault(c.getId(), 0.0))
                        .build())
                .toList();

        return SuperAdminDashboardResponse.builder()
                .totalCompanies(companies.size())
                .totalDrives(allDrives.size())
                .totalCandidates(allCandidates.size())
                .totalRevenueInr(totalRevenue)
                .totalCreditsIssued(totalIssued)
                .totalCreditsUsed(totalUsed)
                .revenueByPack(revenueByPack)
                .drivesByStatus(drivesByStatus)
                .companyUsage(companyUsage)
                .recentInvoices(allInvoices.stream().limit(50).map(this::mapInvoice).toList())
                .packs(packs.stream().map(this::mapPack).toList())
                .build();
    }

    private CompanyBillingDashboardResponse.InvoiceItem applyPackToCompany(
            Company company,
            SubscriptionPack pack,
            CreditTransactionType txType
    ) {
        int current = company.getCreditBalance() != null ? company.getCreditBalance() : 0;
        int nextBalance = current + pack.getCredits();
        company.setCreditBalance(nextBalance);
        companyRepository.save(company);

        CreditTransaction tx = new CreditTransaction();
        tx.setCompany(company);
        tx.setType(txType);
        tx.setCreditsDelta(pack.getCredits());
        tx.setBalanceAfter(nextBalance);
        tx.setDescription("Subscribed to " + pack.getName() + " (+" + pack.getCredits() + " credits)");
        transactionRepository.save(tx);

        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(generateInvoiceNumber());
        invoice.setCompany(company);
        invoice.setSubscriptionPack(pack);
        invoice.setPackName(pack.getName());
        invoice.setCreditsAdded(pack.getCredits());
        invoice.setAmountInr(pack.getPriceInr());
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setIssuedAt(LocalDateTime.now());

        return mapInvoice(invoiceRepository.save(invoice));
    }

    private String generateInvoiceNumber() {
        long count = invoiceRepository.count() + 1;
        return String.format("INV-%d-%04d", Year.now().getValue(), count);
    }

    private SubscriptionPackResponse mapPack(SubscriptionPack p) {
        return SubscriptionPackResponse.builder()
                .id(p.getId())
                .name(p.getName())
                .description(p.getDescription())
                .credits(p.getCredits())
                .priceInr(p.getPriceInr())
                .active(p.isActive())
                .build();
    }

    private CompanyBillingDashboardResponse.InvoiceItem mapInvoice(Invoice i) {
        return CompanyBillingDashboardResponse.InvoiceItem.builder()
                .id(i.getId())
                .invoiceNumber(i.getInvoiceNumber())
                .companyName(i.getCompany().getName())
                .packName(i.getPackName())
                .creditsAdded(i.getCreditsAdded())
                .amountInr(i.getAmountInr())
                .status(i.getStatus())
                .issuedAt(i.getIssuedAt())
                .paymentGateway(i.getPaymentGateway())
                .paymentOrderId(i.getPaymentOrderId())
                .paymentId(i.getPaymentId())
                .paymentMethod(i.getPaymentMethod())
                .build();
    }

    private CompanyBillingDashboardResponse.TransactionItem mapTransaction(CreditTransaction t) {
        return CompanyBillingDashboardResponse.TransactionItem.builder()
                .id(t.getId())
                .type(t.getType())
                .creditsDelta(t.getCreditsDelta())
                .balanceAfter(t.getBalanceAfter())
                .description(t.getDescription())
                .hiringDriveId(t.getHiringDriveId())
                .createdAt(t.getCreatedAt())
                .build();
    }
}
