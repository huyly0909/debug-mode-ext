from PIL import Image

def process_image(input_path, sizes=[16, 48, 128]):
    # Open image
    img = Image.open(input_path).convert("RGBA")
    datas = img.getdata()
    
    # 1. Make white background transparent
    newData = []
    # A simple threshold for "white"
    threshold = 240
    for item in datas:
        # If r, g, b are all above threshold, it's considered white background
        if item[0] > threshold and item[1] > threshold and item[2] > threshold:
            newData.append((255, 255, 255, 0))
        else:
            newData.append(item)
    img.putdata(newData)

    # 2. Find bounding box of non-transparent pixels
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    # 3. Resize and save
    for size in sizes:
        resized_img = img.resize((size, size), Image.Resampling.LANCZOS)
        resized_img.save(f"icon{size}.png", "PNG")

if __name__ == "__main__":
    process_image("/Users/recurve/.gemini/antigravity-ide/brain/06f6bfb5-653d-44b5-a82c-ccb9c4a1bdd8/debug_bug_icon_white_bg_1782716267496.png")
