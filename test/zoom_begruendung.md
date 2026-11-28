# Zoom-Werte Testversion 6 [A]

Bezug: `KAMERA_SICHT_M = 48`, `zoomBasis = min(vw, vh) / 48`. Portrait 390×844 CSS-px: `zoomBasis = 8,125 px/m`.

| | Faktor | z (px/m) | Sichtbreite × -höhe | Blick voraus (Mitte bis oberer Rand, Hochformat) |
|---|---:|---:|---:|---:|
| V5 Stand | 1,35 | 10,97 | 35,6 × 77,0 m | ~38,5 m |
| V5 Vmax (59 km/h) | 0,66 | 5,36 | 72,7 × 157,4 m | ~78,7 m |
| **V6 Stand** | **1,55** | **12,59** | **31,0 × 67,0 m** | **~33,5 m** |
| **V6 Vmax** | **0,82** | **6,66** | **58,5 × 126,7 m** | **~63,3 m** |

Begründung [A]:

- [T] t952u: im Stand zu weit weg, bei Tempo zu stark herausgezoomt. Deshalb Stand > 1,35 und Vmax > 0,66, aber nicht so nah, dass der Roller die Gasse füllt.
- Stand 1,55: Menschen (Maßstab 4,8, Körper ca. 1,5 m) sind im Stand rund 19 CSS-px hoch, Dachszenen (etwas vergrößert) bleiben im Blickfeld erkennbar, ohne das Dach selbst zu ändern.
- Vmax 0,82: bei 59 km/h braucht eine typische Reaktion (~0,8–1,0 s, [A] als Größenordnung, keine neue Messung) etwa 13–16 m, plus typischer Bremsweg eines 50-ccm-Rollers aus 50–60 km/h grob 15–25 m. 63 m Blick voraus deckt das mit Reserve; V5s 79 m wirkten zu weit und machten Figuren unsichtbar.
- Übergang unverändert: Smoothstep über v/VMAX, Kamera folgt mit 1,5/s. Physik, VMAX 16,5 m/s und Lenkung bleiben die von V5.
