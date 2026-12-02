"""Assemble unretouched browser captures for review; no image synthesis or color edits."""
from pathlib import Path
from html import escape
import subprocess

root = Path(__file__).resolve().parents[1] / 'artifacts' / 'refinement'
scenes = [
    ('01-laboratory', '전체 실험'), ('02-controls', '설정 패널'),
    ('03-aluminum', '알루미늄 근접'), ('04-speaker', '스피커·연결부'),
    ('05-mixed', '혼합 입자 전체'), ('06-macro', '입자 매크로'),
    ('07-exploded', '분해도'), ('08-resonance', '진폭·응답 그래프'),
    ('09-presentation', '발표 화면'), ('10-resonance-reveal', '공진 연출'),
    ('11-nodal-contours', '마디선 연출'),
]
sections = []
for name, label in scenes:
    for phase in ('before', 'after'):
        assert (root / phase / f'{name}.png').is_file(), f'Missing {phase}/{name}'
    sections.append(f'<section><h2>{escape(label)}</h2><div class="pair">' + ''.join(
        f'<figure><figcaption>{phase.upper()}</figcaption><a href="{phase}/{name}.png"><img loading="lazy" src="{phase}/{name}.png" alt="{escape(label)} {phase}"></a></figure>'
        for phase in ('before', 'after')) + '</div></section>')

for name in ('01-laboratory', '06-macro'):
    # Same experiment-stage bounds in the two original 2400x1500 screenshots.
    crop = 'crop=1866:1131:504:201,' if name == '06-macro' else ''
    filters = f'[0:v]{crop}scale=1000:-1:flags=lanczos,pad=1008:ih:0:0:color=0x141b22[left];[1:v]{crop}scale=1000:-1:flags=lanczos[right];[left][right]hstack[out]'
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
        '-i', str(root / 'before' / f'{name}.png'),
        '-i', str(root / 'after' / f'{name}.png'),
        '-filter_complex', filters, '-map', '[out]', '-frames:v', '1', '-pix_fmt', 'rgb24',
        str(root / f'compare-{name}.png')], check=True)

materials = []
for name, label in [('sand', '규사'), ('salt', '소금'), ('sugar', '설탕'), ('glass', '유리 비즈'), ('tea', '녹차분말')]:
    image = f'after/material-{name}.png'
    assert (root / image).is_file(), image
    materials.append(f'<figure><figcaption>{label}</figcaption><a href="{image}"><img loading="lazy" src="{image}" alt="{label} 근접"></a></figure>')

(root / 'index.html').write_text('''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chladni refinement comparison</title><style>
body{margin:0;padding:28px;background:#11171d;color:#dce4ea;font:14px/1.6 system-ui,sans-serif}h1{font-size:22px}h2{font-size:17px;margin:36px 0 10px}p{color:#a6b6c2;max-width:1000px}figure{margin:0;min-width:0}figcaption{font-size:12px;color:#a4c3ca;margin-bottom:8px}.pair,.materials{display:grid;grid-template-columns:1fr 1fr;gap:14px}img{display:block;width:100%;border:1px solid #34434e;border-radius:3px}a{color:#a4d3d6}@media(max-width:800px){.pair,.materials{grid-template-columns:1fr}}
</style><h1>Chladni — 전후 렌더 비교</h1><p>2026-11-30 · 기준 774a33c · 1600×1000 / DPR 1.5. 이미지를 클릭하면 원본이 열린다. 정지 비교는 동일한 물리 조건·저장 시점으로 촬영했다. 분석 화면 높이와 연출 카메라 경로는 개선 사항에 따라 다르다. 이미지 색상·재질을 후처리하지 않았다.</p>''' + ''.join(sections) + '<h2>입자 종류별 근접</h2><p>계산하지 않은 외형 검사. 녹차 100 µm·1000 kg/m³는 검사에만 사용한 합성 가정이며 실측 물성이 아니다.</p><div class="materials">' + ''.join(materials) + '</div><h2>실제 속도 발표 연출</h2><video controls preload="metadata" style="width:100%" src="motion/presentation.webm"></video></html>', encoding='utf-8')
print(root / 'index.html')
