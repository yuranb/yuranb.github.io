# 橱窗素材

`collection.webp` 由内置 imagegen 生成透明静物素材表，转码为 WebP，原图无人物。橱窗和搭配师旁的静物均为示意图。形象卡的图见文末。

## 生成提示词

Create one transparent PNG photo sprite sheet for a high-end fashion e-commerce interactive window. Square aspect, highest resolution. EXACT grid THREE columns by THREE rows, each of 9 equal square cells contains ONE standalone isolated product, fully inside its cell with 5 percent clear gutter. Clean alpha cutouts, absolutely NO background, no shadows on ground, no grid lines or dividers, no text, no labels or branding, no people. Dramatic real studio product photography, realistic flowing fabric folds, crisp directional silver rim lighting from above, luxury design, consistent front view. First row, left to right: 1. stunning bright chartreuse lime yellow nylon technical hooded windbreaker jacket with high collar, utility pockets and black zipper on slim chrome hanger, dramatic volume, slightly flared sleeves. 2. tailored oversized silver gray double breasted suit blazer on thin chrome hanger. 3. vibrant burnt orange outdoor utility parka on thin chrome hanger. Middle row: 4. deep vermilion red ribbed knit cardigan on thin chrome hanger. 5. rich dark chocolate brown leather bomber with shearling collar on thin chrome hanger. 6. charcoal black wide leg pleated trousers hanging from metal clip hanger, with flowing legs. Bottom row: 7. one ivory and silver athletic retro runner chunky mesh shoe with laces facing left, three-quarter view. 8. one luxurious black soft leather curved crescent handbag with a short loop handle and silver hardware. 9. one black polished chunky loafer facing left, three-quarter view. Make sure all six hangers have visible hanging hooks on top centered. No element extends into another cell.

## 2026-12 第二版

- `collection.webp`：原素材表重新压缩，内容未改。
- `props.webp`：直筒裤和百褶裙由 `collection.webp` 里的阔腿裤重新塑形得到；公文包、双肩包、梳子、色卡、项链由本项目用代码建模渲染，不含第三方素材。
- 同一件单品的其他颜色由 CSS 滤镜调色得到。
- 形象卡照片来自全站共用的 `../../assets/outfits/`，来源见该目录的 CREDITS.md。

## 搭配师橱窗

`displays/s1.webp` 至 `displays/s8.webp` 为本版八扇橱窗的浏览器渲染图。原陈列取自 80efa93 的 `app.mjs` 和 `style.css`，只使用上述两张素材表和原有打光。首页与预约页共用同一张图。
