export function distinctSkills(input = []) {
  const unique = new Map();
  for (const raw of input) {
    const name = raw.trim().replace(/\s+/g, ' ');
    const key = name.toLowerCase();
    if (key && !unique.has(key)) unique.set(key, name);
  }
  return [...unique.values()];
}

export function compareSkills(skills, required) {
  const relevant = distinctSkills((required || '').split(','));
  const listed = new Set(distinctSkills(skills).map(s => s.toLowerCase()));
  return {
    shared: relevant.filter(name => listed.has(name.toLowerCase())),
    unlisted: relevant.filter(name => !listed.has(name.toLowerCase())),
  };
}

export function hasCareer(career) {
  return !!career && Object.values(career).some(v => Array.isArray(v) ? v.length > 0 : !!v?.trim());
}

export function careerError(career) {
  const skills = distinctSkills(career?.skills);
  if (skills.length > 15 || skills.some(s => s.length > 45)) return 'Use up to 15 skills with a maximum of 45 characters each.';
  for (const key of ['portfolioUrl','linkedInUrl']) {
    const value = career?.[key]?.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || /\s/.test(value)) throw new Error();
      if (key === 'linkedInUrl' && (!/(^|\.)linkedin\.com$/i.test(url.hostname) || !/^\/in\/[^/]+\/?$/.test(url.pathname))) throw new Error();
    } catch {
      return key === 'linkedInUrl' ? 'Use a LinkedIn profile link like https://www.linkedin.com/in/your-name.' :
        'Use a complete portfolio link beginning with https://.';
    }
  }
  return '';
}

export function profileInsights(profile) {
  const career = profile.career || {};
  const experience = profile.experiences?.some(e => e.company?.trim() && e.jobRole?.trim());
  const education = profile.educations?.some(e => e.collegeName?.trim() && e.degree?.trim());
  const steps = [
    [profile.fullName?.trim() && profile.phone?.trim(), 'Add your name and phone number', 'contact'],
    [career.targetRole?.trim(), 'Add the role you want', 'targetRole'],
    [career.summary?.trim(), 'Introduce yourself in a few lines', 'summary'],
    [distinctSkills(career.skills).length, 'List the skills you use', 'skills'],
    [profile.resumeUrl, 'Upload a resume', 'resume'],
    [experience || education, 'Add education or work experience', 'background'],
    [career.project?.trim() || career.portfolioUrl?.trim(), 'Describe a project or link your work', 'project'],
  ];
  const missing = steps.filter(([ready]) => !ready);
  return { total: steps.length, completed: steps.length - missing.length, missing };
}
