import os
from PIL import Image, ImageDraw

icons_dir = os.path.join(os.path.dirname(__file__), 'chrome-extension', 'icons')
os.makedirs(icons_dir, exist_ok=True)

def create_icon(size, filename):
    img = Image.new('RGBA', (size, size), color='#0d1117')
    draw = ImageDraw.Draw(img)
    
    border_width = max(1, size // 12)
    draw.rounded_rectangle(
        [border_width, border_width, size - border_width, size - border_width],
        radius=max(2, size // 8),
        outline='#00e5a0',
        width=border_width
    )
    
    if size >= 48:
        r = size // 6
        center = size // 2
        draw.ellipse([center - r, center - r, center + r, center + r], fill='#00e5a0')
        
    img.save(os.path.join(icons_dir, filename), 'PNG')
    print(f'Created {filename} ({size}x{size})')

create_icon(16, 'icon16.png')
create_icon(48, 'icon48.png')
create_icon(128, 'icon128.png')
print('Real PNG icons generated successfully!')
