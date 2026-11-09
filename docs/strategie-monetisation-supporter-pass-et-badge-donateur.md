# Mémo Stratégique : Monétisation Future, Supporter Pass & Badge Donateur 💎🏆

Ce document consigne la feuille de route stratégique pour la monétisation future de **StageCleared**. Il définit la frontière entre les fonctionnalités gratuites d'acquisition virale et les contreparties cosmétiques premium destinées aux soutiens du projet.

---

## 🏛️ 1. Philosophie & Invariants Éthiques

Le succès de StageCleared repose sur son ADN **Local-First, Souverain & Zéro-Tracking**. La monétisation doit respecter scrupuleusement ces trois principes cardinaux :

1. **Zéro Paywall sur les Données du Joueur :**
   - La gestion de la ludothèque, les statuts, les notes centésimales, le radar des sorties, le vote TGA et l'export standard du Game Wrapped doivent rester **100% gratuits et illimités à vie**.
   - Aucune limitation artificielle de quota (ex: « limité à 50 jeux sans compte pro ») ne doit jamais être introduite.
2. **Zéro Monétisation par la Surveillance :**
   - Aucune publicité invasive, aucun cookie tiers, aucune vente de données à des courtiers d'audience (*data brokers*).
3. **Modèle « Supporter Pass » / Mécénat Cosmétique :**
   - Inspiré des modèles vertueux du web indépendant (Wikipedia, Obsidian, BuyMeACoffee, Letterboxd Pro).
   - Le joueur paie pour **soutenir un développeur indépendant**, arborer son statut de mécène (*flex social*) et débloquer des finitions esthétiques prestigieuses.

---

## 🎖️ 2. L'Élément Clé : Le Sceau & Badge Donateur (Supporter Badge)

Dans le monde du jeu vidéo, le statut social et la fierté d'avoir découvert une pépite avant tout le monde sont des leviers psychologiques puissants.

### Le Sceau Holographique sur le Bilan Wrapped
- Un sceau officiel **« StageCleared Supporter »** gravé dans un coin de la carte d'exportation (finition or métallique ou hologramme irisé).
- Lorsque le joueur partage son bilan de fin d'année sur Twitter/X, Discord ou Bluesky, ce sceau authentifie son statut de mécène et de curateur exigeant.

### Le Badge In-App
- Affichage d'une icône trophée ou diamant discret à côté du logo dans l'en-tête de l'application et dans la vue Paramètres.
- Possibilité d'afficher son pseudo de joueur dédicacé (*« Ludothèque certifiée de @Arnaud »*).

---

## 🎨 3. Le Pack Cosmétique « StageCleared PRO » (Game Wrapped & Profil)

Pour donner une valeur perçue irrésistible au Supporter Pass sans toucher au cœur de l'application :

### A. Packs de Thèmes Artistiques & Textures d'Export
En complément du thème *Obsidian* et du thème *Primary* (gratuits), le Supporter Pass débloque des ambiances visuelles uniques pour la carte Wrapped :
- **Thème Cyberpunk 2077 :** Scanlines discrètes, néons cyan/jaune acide, police glitchée et grille matricielle.
- **Thème Rétro 16-Bit / Arcade :** Cadre inspiré des bornes CRT, typographie pixel art, palette rétro dot-matrix.
- **Thème Dark Fantasy / Souls-like :** Dorures gothiques baroques, parchemin sombre, orbes dorées évanescentes.
- **Thème Synthwave Sunset :** Grille en perspective rose et orange avec soleil dégradé 80s.
- **Thème Manga Noir & Blanc :** Trame d'impression japonaise (*screentone*), encre de Chine et calligraphie brute.

### B. Personnalisation & Signature du Filigrane (Watermark)
- **Version Gratuite :** Filigrane officiel obligatoire : *« Généré sur StageCleared.com • Local-First Gaming »* (moteur d'acquisition viral).
- **Supporter Pass :**
  - Option 1 : Remplacer par sa signature personnelle (*« Curated by @MonPseudo on StageCleared »* avec lien vers son profil/réseau).
  - Option 2 : Watermark ultra-discret ou masqué pour un visuel épuré.

### C. Export Carrousel Multi-Slides (Instagram & TikTok)
- Au lieu d'une seule image condensée, génération en un clic d'un **pack carrousel de 3 images 9:16 ou 1:1** prêt à poster :
  - **Slide 1 :** Chiffres clés & podium principal (l'affiche choc).
  - **Slide 2 :** Top 10 complet avec jaquettes HD et commentaires personnels.
  - **Slide 3 :** Analyse critique (Divergences presse, Jeu Totem, Désillusion, Candidat GOTY).

### D. Stickers Virtuels Déblocables
- Stickers gaming vintage à coller sur la carte Wrapped avant export :
  - 🏆 *« 100% Platine Hunter »*
  - 📚 *« Backlog Slayer »*
  - 🕹️ *« Indie Connoisseur »*
  - 💀 *« Souls Survivor »*

---

## 💳 4. Grille Tarifaire & Intégration Technique Future

### Positionnement Tarifaire Recommandé
- **Achat Unique « À Vie » (Lifetime Supporter) :** **2,99 € à 4,99 €** (prix d'un café / micro-transaction accessible).
- **Éviter impérativement l'abonnement récurrent mensuel** qui rebute les utilisateurs pour un tracker personnel et génère de la friction cognitive.

### Architecture Technique Côté Client (Local-First Compatible)
1. **Passerelle de paiement :** Stripe Checkout ou LemonSqueezy (gestion automatisée de la TVA européenne).
2. **Validation sans compte obligatoire :**
   - À l'issue du paiement, un code de licence cryptographique court (ex: `SC-PRO-XXXX-XXXX`) est généré.
   - L'utilisateur le colle dans les Paramètres de StageCleared.
   - Une clé publique asymétrique (Ed25519) vérifie localement la signature du code sans avoir besoin de maintenir une base de données d'utilisateurs.
   - La licence est enregistrée dans IndexedDB et automatiquement incluse dans la sauvegarde JSON (`stagecleared-backup.json`).

---

## 📌 5. Tableau de Synthèse : Gratuit vs PRO

| Fonctionnalité Game Wrapped | Gratuit (Actuel & Pérenne) | StageCleared PRO / Supporter |
| :--- | :---: | :---: |
| **Formats 9:16 (Story) & 1:1 (Post)** | ✅ Oui | ✅ Oui |
| **Export PNG Ultra-HD Retina (Canvas 2x)** | ✅ Oui | ✅ Oui |
| **Ambiance Sombre Obsidian** | ✅ Oui | ✅ Oui |
| **Ambiance Teintée Couleur Thème (Primary)** | ✅ Oui | ✅ Oui |
| **Toggles de données (Heures, Totem/Désillusion)** | ✅ Oui | ✅ Oui |
| **Thèmes artistiques (Cyberpunk, 16-Bit, Souls, Synth)** | ❌ Non | 💎 Inclus |
| **Sceau Mécène / Badge Hologramme Donateur** | ❌ Non | 💎 Inclus |
| **Watermark personnalisable (@MonPseudo)** | ❌ Non | 💎 Inclus |
| **Générateur de Carrousel Multi-Slides (Instagram)** | ❌ Non | 💎 Inclus |
| **Stickers & Badges Trophées à coller** | ❌ Non | 💎 Inclus |
