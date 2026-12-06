# Pif Paf Neige !

Bataille de boules de neige en 3D pour petits et grands. Chacun derrière son fort : on vise, on lance, on se cache.

- **Modes** : contre l'ordi (Bonhomme Givré, 3 niveaux) ou à deux sur le même écran.
- **Personnages** : Lina, Amara, Kenji, Mateo, Priya, Kofi (origines variées, aucun mis en avant).
- **Plateformes** : navigateur d'abord (https://pifpaf.lesrey.ch), puis Android et iPhone avec le même code.

## Comment jouer

1. Pose ton doigt (ou la souris) et tire en arrière comme un lance-pierre. Les points jaunes montrent la trajectoire.
2. Lâche pour lancer. Plus tu tires loin, plus c'est fort. Attention au vent.
3. Reste appuyé sur « Se cacher » : tu es protégé et tu refais des boules (5 au maximum).
4. 3 cœurs par manche. À la fin du temps, celui qui a le plus de cœurs gagne la manche ; en cas d'égalité, mort subite.

Clavier : S (ou Espace en solo) = se cacher joueur 1, flèche du bas = se cacher joueur 2, Échap = pause.

## Développement

```bash
npm install
npm run dev      # serveur local (aussi accessible depuis le téléphone sur le même Wi-Fi)
npm run build    # version à mettre en ligne dans dist/
```

Code : Three.js + Vite, sans moteur lourd. Tout est fabriqué par le code (modèles 3D, sons, musique) : aucun fichier image ou audio à gérer.

| Fichier | Rôle |
|---|---|
| `src/characters.js` | Les 6 enfants et Bonhomme Givré, leurs animations |
| `src/world.js` | Décor, forts, neige, éclaboussures |
| `src/game.js` | Règles : lancers, collisions, vies, manches, ordinateur |
| `src/audio.js` | Sons et musique fabriqués en direct |
| `src/main.js` | Écrans, commandes tactiles, caméra, boucle |
