ViaDeck – drobné opravy pred ďalšími zásahmi (0.8.5.5)

Obsah ZIP-u sú štyri kompletné náhradné súbory pre repozitár Info-GPS:
- index.html
- viadeck-access.js
- viadeck-company-nav.js
- live.html

Zmeny:
1. Názov aktívnej spoločnosti je vo firemnom pracovnom priestore pružne vložený medzi logo ViaDecku a pravé tlačidlá. Pri úzkom displeji sa text skráti namiesto prekrývania.
2. ViaDeck Live používa rovnakú tmavú mapu OpenFreeMap ako hlavná aplikácia. Odstraňuje sa CARTO mapa, ktorá teraz vyžaduje API kľúč.
3. Verzia sa zvýši z 0.8.5.4 na 0.8.5.5, aby sa načítali nové súbory bez starej cache.

Postup cez GitHub web:
1. Vytvor novú vetvu z main, napríklad fixes-before-big-changes.
2. Rozbaľ ZIP do počítača.
3. V novej vetve otvor každý zo štyroch súborov v GitHube, klikni na ceruzku, nahraď celý obsah obsahom rovnomenného súboru z rozbaleného priečinka a ulož zmenu do tejto vetvy.
4. Keď budú všetky štyri zmeny uložené, vytvor Pull request: base main, compare fixes-before-big-changes.
5. Skontroluj firemný názov na mobile aj mapu v live.html pred zlúčením.

Dôležité: neuploaduj samotný ZIP do repozitára. Je to balíček s náhradnými zdrojovými súbormi.
