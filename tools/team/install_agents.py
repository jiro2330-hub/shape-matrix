# -*- coding: utf-8 -*-
"""tools/team/agents/*.md 를 .claude/agents/ 로 복사한다 (Claude Code가 담당자를 알아보게).
.claude 폴더는 원격 작업에서 직접 쓸 수 없어서 이 단계를 사용자가 한 번 실행한다.
역할 파일을 고치면 다시 실행할 것."""
import pathlib, shutil
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
src = ROOT / 'tools' / 'team' / 'agents'
dst = ROOT / '.claude' / 'agents'
dst.mkdir(parents=True, exist_ok=True)
for f in sorted(src.glob('*.md')):
    shutil.copy2(f, dst / f.name)
    print('복사', f.name)
print('완료:', dst)
