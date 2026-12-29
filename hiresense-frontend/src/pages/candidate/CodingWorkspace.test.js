import { selectedAnswers } from './CodingWorkspace';
jest.mock('../../api/candidatePortalApi', () => ({}));

test('submits only the selected language for each problem', () => {
  const problems = [{id:'first',defaultLanguage:'java'}, {id:'second',defaultLanguage:'cpp'}];
  const drafts = {first:{language:'python',python:'return 3',java:'return 4;'},second:{cpp:'return 5;'}};
  expect(selectedAnswers(problems,drafts)).toEqual({
    codingLanguage:'mixed',codingLanguages:{first:'python',second:'cpp'},
    codeSubmissions:{first:'return 3',second:'return 5;'},
  });
});

test('does not submit an untouched starter as a solution', () => {
  const p = { id:'first', defaultLanguage:'java',templates:{java:{body:'// TODO'}} };
  expect(selectedAnswers([p],{first:{java:'// TODO'}}).codeSubmissions.first).toBe('');
});
