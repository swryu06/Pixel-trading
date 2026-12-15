// 브라우저에는 파일이 없습니다. tokenUsage.ts 에서 앱이 쓰는 것은 workTokens 뿐이라 이 함수들은 불리지 않습니다.
const no = () => { throw new Error('파일 시스템은 브라우저에서 쓸 수 없습니다'); };
export const mkdirSync = no, readFileSync = no, renameSync = no, writeFileSync = no, dirname = no;
