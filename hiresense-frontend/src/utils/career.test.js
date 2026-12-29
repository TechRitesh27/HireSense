import { careerError, compareSkills, distinctSkills, hasCareer, profileInsights } from './career';

test('skill overlap keeps distinct names and never treats JavaScript as Java', () => {
  expect(distinctSkills(['Java ', 'JAVA', '', ' C++'])).toEqual(['Java', 'C++']);
  expect(compareSkills(['JavaScript', 'c++'], 'Java, React, C++, C++')).toEqual({
    shared: ['C++'], unlisted: ['Java', 'React'],
  });
});

test('links exclude credentials and misleading LinkedIn domains', () => {
  expect(careerError({ portfolioUrl: 'javascript:alert(1)' })).toBeTruthy();
  expect(careerError({ portfolioUrl: 'https://my.company@example.test' })).toBeTruthy();
  expect(careerError({ linkedInUrl: 'https://linkedin.com.example.test/in/name' })).toBeTruthy();
  expect(careerError({ linkedInUrl: 'https://www.linkedin.com/in/name' })).toBe('');
});

test('checklist responds to evidence without treating an empty record as complete', () => {
  expect(hasCareer({skills:[], summary:' '})).toBe(false);
  expect(profileInsights({educations:[{}]}).completed).toBe(0);
  const profile = {fullName:'Jane Ray',phone:'1234567890',resumeUrl:'file',educations:[{collegeName:'College',degree:'Design'}],
    career:{skills:['Sketch'],targetRole:'Designer',summary:'Designer',project:'Designed a map'}};
  expect(profileInsights(profile).missing).toEqual([]);
  expect(profileInsights({...profile,career:{...profile.career,project:''}}).completed).toBe(6);
});
