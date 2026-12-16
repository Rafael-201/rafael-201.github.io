"""Prépare les images et les calques de la scène d'accueil (app/scene/).

Pour chaque vue de app/scene.json :
- <vue>.webp : l'image servie (réduite à serve_w si indiqué) ;
- <vue>-<zone>-eclat.webp : la zone éclaircie, découpée à sa forme et recadrée sur elle ;
- <vue>-<zone>-ombre.webp : tout le reste assombri, bord fondu (demi-résolution, étirée à l'affichage).
Le cadre de chaque calque d'éclat est réécrit dans scene.json (« cadre »).

Usage : python3 outils/scene_calques.py   (OpenCV et Pillow ; images sources dans outils/sources/<vue>.png)
Non publié : le workflow ne copie que index.html, modules.json, robots.txt, core et app.
"""
import json
import cv2
import numpy as np
from PIL import Image

SCENE = "app/scene.json"
OUT = "app/scene/"
SRC = "outils/sources/"
SHADOW = (18, 4, 12)          # BGR de l'ombre (prune très sombre)
SHADOW_ALPHA = 0.62


def mask(shape_pts, w, h, feather):
    m = np.zeros((h, w), np.uint8)
    pts = np.round(np.array(shape_pts, np.float64) * 16).astype(np.int32)
    cv2.fillPoly(m, [pts], 255, lineType=cv2.LINE_AA, shift=4)
    if feather > 0:
        k = int(feather * 3) | 1
        m = cv2.GaussianBlur(m, (k, k), feather)
    return m


def save_webp(bgra_or_bgr, path, quality):
    if bgra_or_bgr.shape[2] == 4:
        img = Image.fromarray(cv2.cvtColor(bgra_or_bgr, cv2.COLOR_BGRA2RGBA))
    else:
        img = Image.fromarray(cv2.cvtColor(bgra_or_bgr, cv2.COLOR_BGR2RGB))
    img.save(path, "WEBP", quality=quality, method=6)


def main():
    scene = json.load(open(SCENE, encoding="utf-8"))
    for vid, vue in scene["vues"].items():
        src = cv2.imread(SRC + vid + ".png", cv2.IMREAD_COLOR)
        h, w = src.shape[:2]
        assert (w, h) == (vue["w"], vue["h"]), (vid, w, h)
        sw = vue.get("serve_w", w)
        served = src if sw == w else cv2.resize(src, (sw, round(h * sw / w)), interpolation=cv2.INTER_AREA)
        save_webp(served, OUT + vue["image"], 84)

        for z in vue["zones"]:
            # éclat : la zone éclaircie et un peu plus saturée, bord net à peine adouci
            m = mask(z["forme"], w, h, max(1.6, w * 0.0022))
            # gain proportionnel à la luminosité : les reflets et néons montent, les fonds sombres bougent peu
            f = src.astype(np.float32)
            gain = 1 + (z.get("eclat", 1.35) - 1) * 1.6 * (f / 255.0)
            lit = np.clip(f * gain, 0, 255).astype(np.uint8)
            hsv = cv2.cvtColor(lit, cv2.COLOR_BGR2HSV)
            hsv[..., 1] = cv2.convertScaleAbs(hsv[..., 1], alpha=1.12)
            lit = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
            ys, xs = np.where(m > 2)
            x0, y0 = max(0, xs.min() - 2), max(0, ys.min() - 2)
            x1, y1 = min(w, xs.max() + 3), min(h, ys.max() + 3)
            bgra = np.dstack([lit[y0:y1, x0:x1], m[y0:y1, x0:x1]])
            save_webp(bgra, f"{OUT}{vid}-{z['id']}-eclat.webp", 86)
            z["cadre"] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]

            # ombre : tout sauf la zone, à demi-résolution, bord très fondu
            hw, hh = w // 2, h // 2
            half = [[x / 2, y / 2] for x, y in z["forme"]]
            hole = mask(half, hw, hh, hw * 0.018)
            alpha = ((255 - hole.astype(np.float32)) * SHADOW_ALPHA).astype(np.uint8)
            sh = np.zeros((hh, hw, 4), np.uint8)
            sh[..., 0], sh[..., 1], sh[..., 2], sh[..., 3] = SHADOW[0], SHADOW[1], SHADOW[2], alpha
            save_webp(sh, f"{OUT}{vid}-{z['id']}-ombre.webp", 70)
            print(vid, z["id"], "ok", z["cadre"])

    with open(SCENE, "w", encoding="utf-8") as f:
        json.dump(scene, f, ensure_ascii=False, indent=2)
        f.write("\n")


if __name__ == "__main__":
    main()
