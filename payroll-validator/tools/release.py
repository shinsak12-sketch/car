"""배포 zip 두 개 만들기 (*.md 는 넣지 않음)
  설치용  : 급여검증프로그램/program + 빈 storage 틀(연도/공통·월 · data · backup)
  업데이트용: program 폴더만 — 쓰던 storage 는 그대로 두고 program 만 통째로 바꿈
사용: python3 payroll-validator/tools/release.py  → payroll-validator/dist/ 에 생성"""
import os, re, zipfile, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PROG = os.path.join(ROOT, 'program')
DIST = os.path.join(ROOT, 'dist')
TOP = '급여검증프로그램'

def version():
    s = open(os.path.join(PROG, 'js', 'app.js'), encoding='utf-8').read()
    return re.search(r"PV_BUILD\['app'\] = '([^']+)'", s).group(1)

def check_versions(v):
    bad = []
    for f in os.listdir(os.path.join(PROG, 'js')):
        s = open(os.path.join(PROG, 'js', f), encoding='utf-8').read()
        m = re.search(r"PV_BUILD\['(\w+)'\] = '([^']+)'", s)
        if m and m.group(2) != v: bad.append(f + '=' + m.group(2))
    html = open(os.path.join(PROG, 'index.html'), encoding='utf-8').read()
    for q in set(re.findall(r'\?v=([0-9.]+)', html)):
        if q != v: bad.append('index.html ?v=' + q)
    if bad: raise SystemExit('버전 섞임: ' + ', '.join(bad))

def program_files():
    for d, _, fs in os.walk(PROG):
        for f in sorted(fs):
            if f.lower().endswith('.md') or f.startswith('.'): continue
            full = os.path.join(d, f)
            yield full, os.path.relpath(full, PROG).replace(os.sep, '/')

START = """급여검증 프로그램 {v}  ·  Made by SHIN

[처음 설치]
1. 이 폴더(급여검증프로그램)를 원하는 곳에 둠
2. storage/{y}/공통 에 매달 같은 파일: 연봉내역 · 직원명부 · 발령 · 휴가 · 공휴일 · 기타수당
3. storage/{y}/{yy}.{mm} 같은 월 폴더에 그 달 급여대장 (연차·생산성·기타 업로드 파일도 여기)
4. program/index.html 을 크롬 또는 엣지로 열고 [storage 폴더 연결] → storage 폴더 고르기
   (한 번만 하면 다음부터 바로 열림)

[업데이트]
업데이트용 zip 의 program 폴더로 기존 program 폴더를 통째로 바꿈. storage 는 그대로 둠.

[저장]
처리내역 · 수기입력 · 퇴직자 · 기준값은 storage/data 에 엑셀로 자동 저장,
30분마다 storage/backup 에 백업됨.
"""

def main():
    v = version(); check_versions(v)
    os.makedirs(DIST, exist_ok=True)
    now = datetime.date.today(); y = now.year; yy = str(y)[2:]; mm = '%02d' % now.month
    inst = os.path.join(DIST, f'{TOP}_v{v}_설치용.zip')
    upd = os.path.join(DIST, f'{TOP}_v{v}_업데이트용.zip')
    with zipfile.ZipFile(inst, 'w', zipfile.ZIP_DEFLATED) as z:
        for full, rel in program_files(): z.write(full, f'{TOP}/program/{rel}')
        for d in [f'storage/{y}/공통/', f'storage/{y}/{yy}.{mm}/', 'storage/data/', 'storage/backup/']:
            z.writestr(f'{TOP}/{d}', '')
        z.writestr(f'{TOP}/처음_읽어주세요.txt', START.format(v=v, y=y, yy=yy, mm=mm))
    with zipfile.ZipFile(upd, 'w', zipfile.ZIP_DEFLATED) as z:
        for full, rel in program_files(): z.write(full, f'program/{rel}')
    for p in (inst, upd): print(os.path.relpath(p, os.getcwd()), os.path.getsize(p) // 1024, 'KB')

if __name__ == '__main__': main()
