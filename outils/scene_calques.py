"""Prépare les images et les calques de la scène d'accueil (app/scene/).

Pour chaque vue de app/scene.json :
- <vue>.webp : l'image servie ; sous 2400 px de large, elle est servie en double résolution pour rester
  nette sur les écrans haute densité : depuis outils/sources/<vue>-hd.webp (agrandissement IA fourni,
  ramené exactement au double) s'il existe, sinon agrandissement Lanczos + accentuation légère ;
- <vue>-<zone>-eclat.webp : la zone éclaircie, découpée à sa forme et recadrée sur elle ;
- <vue>-<zone>-ombre.webp : tout le reste assombri, bord fondu (demi-résolution, étirée à l'affichage).
Le cadre de chaque calque d'éclat est réécrit dans scene.json (« cadre »).

Usage : python3 outils/scene_calques.py   (OpenCV et Pillow ; images sources dans outils/sources/<vue>.png)
Non publié : le workflow ne copie que index.html, modules.json, robots.txt, core et app.
"""
import json
import os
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


def crisp(img, up):
    """Agrandit (Lanczos) puis accentue légèrement les contours (masque flou)."""
    if up != 1:
        img = cv2.resize(img, None, fx=up, fy=up, interpolation=cv2.INTER_LANCZOS4)
    blur = cv2.GaussianBlur(img, (0, 0), 1.1 * up)
    return cv2.addWeighted(img, 1.55, blur, -0.55, 0)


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
        up = 2 if w < 2400 else 1
        hd = cv2.imread(SRC + vid + "-hd.webp", cv2.IMREAD_COLOR) if up == 2 and os.path.exists(SRC + vid + "-hd.webp") else None
        if hd is not None:
            if hd.shape[:2] != (h * 2, w * 2):
                hd = cv2.resize(hd, (w * 2, h * 2), interpolation=cv2.INTER_AREA)
            big = hd
        else:
            big = crisp(src, up)
        print(vid, "source HD" if hd is not None else ("agrandissement Lanczos" if up == 2 else "taille d'origine"))
        save_webp(big, OUT + vue["image"], 86)
        H2, W2 = big.shape[:2]

        for z in vue["zones"]:
            # éclat : la zone éclaircie et un peu plus saturée, bord net à peine adouci
            forme2 = [[x * up, y * up] for x, y in z["forme"]]
            m = mask(forme2, W2, H2, max(1.6, W2 * 0.0022))
            # gain proportionnel à la luminosité : les reflets et néons montent, les fonds sombres bougent peu
            f = big.astype(np.float32)
            gain = 1 + (z.get("eclat", 1.35) - 1) * 1.6 * (f / 255.0)
            lit = np.clip(f * gain, 0, 255).astype(np.uint8)
            hsv = cv2.cvtColor(lit, cv2.COLOR_BGR2HSV)
            hsv[..., 1] = cv2.convertScaleAbs(hsv[..., 1], alpha=1.12)
            lit = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
            ys, xs = np.where(m > 2)
            x0, y0 = max(0, xs.min() - 2), max(0, ys.min() - 2)
            x0, y0 = x0 - x0 % up, y0 - y0 % up
            x1, y1 = min(W2, xs.max() + 3), min(H2, ys.max() + 3)
            x1, y1 = x1 + (-(x1 - x0)) % up, y1 + (-(y1 - y0)) % up
            bgra = np.dstack([lit[y0:y1, x0:x1], m[y0:y1, x0:x1]])
            save_webp(bgra, f"{OUT}{vid}-{z['id']}-eclat.webp", 86)
            # cadre en pixels de l'image d'origine (coordonnées de scene.json)
            z["cadre"] = [int(x0 // up), int(y0 // up), int((x1 - x0) // up), int((y1 - y0) // up)]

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
