# Quellen zum 50-ccm-Zweitakt-Rollersound (V6)

Der Klang selbst ist vollständig synthetisiert (WebAudio, keine Aufnahme, keine fremde Tondatei). Die Zahlen stammen aus Werkstatt-Handbüchern:

1. **Vespa ET2 50 cc Service Manual** (Piaggio): Einzylinder-Zweitakter, Leerlauf **1.800 ± 100/min**, automatisches Variatorgetriebe (CVT).  
   https://www.pchelper.org.uk/manuals.wotmeworry.org.uk/Vespa/ET2/Vespa%20Service%20Manual%20ET2%2050cc.pdf
2. **Vespa LX50 2-stroke Workshop Manual** (Piaggio Hi-PER2, 49,40 ccm): Leerlauf **1.800 bis 2.000/min**, CVT („automatic expandable pulley variator“).  
   https://www.vespaforum.com/manuals/Vespa/LX50/LX50%202%20Stroke/Vespa%20LX50%202stroke%20Workshop%20Manual.pdf
3. **Vespa S 50 2T Service Station Manual**: Leerlauf **1.800 ± 100/min**, Nennleistung **3,2 kW bei 7.500/min**, Drehmoment 4,4 Nm bei 6.500/min.  
   https://www.49ccscoot.com/manuals/Vespa_S_50_2T_Service_Manual.pdf

Ableitung [A]:

- Zweitakter, eine Zündung je Umdrehung: Frequenz `f = rpm / 60`. Leerlauf 1.800/min → **30 Hz**, Volllast 7.500/min → **125 Hz**. Im Spiel: `f = 30 + r * 100` (30–130 Hz).
- CVT: Die Solldrehzahl folgt vor allem dem Gas, nicht linear der Geschwindigkeit (anders als in V5, dort klang die Tonhöhe wie eine mit dem Tempo steigende Drohne).
- Im Leerlauf mischt ein Halbfrequenz-Anteil (gelegentliches Aussetzen, „four-stroking“). Das ist ein typisches Zweitakt-Leerlaufverhalten; es wird hier nur als Synthese-Mittel verwendet, nicht aus einer Aufnahme.
