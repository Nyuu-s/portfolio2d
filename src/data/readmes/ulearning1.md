This is my first game made with Unreal Engine. It's a third-person PvE game where you can break things and kill creatures, although this project was mostly to understand how Unreal works, so it isn't a complete fine-tuned game.

- [Download 1.0.0 (GitHub releases)](https://github.com/Nyuu-s/ULearning1/releases/tag/1.0.0)

I made a simple start menu to launch the actual game. The goal is to kill the wolf in the dungeon. You can pick up several items like swords, gold, souls and hearts, which affect your health. Gold and souls currently have no use besides the high score.

![](ulearning1/start-game.mp4)

Each heart color has a different effect, which can be tweaked in the editor, so two hearts of the same color may affect your health by different values. Red ones increase your current health (add 20 or more). Green ones increase your max health. Yellow ones increase both current and max health. Finally, purple ones set your current health to a value, which could be 1 or 1000 depending on your luck :)

![](ulearning1/weapon-combat.mp4)

I used animation blend spaces and motion warping for enemy attacks, so dodging must be done at the right moment. There are 3 types of enemies: paladins, insects and the wolf.

![](ulearning1/enemy-type-2.mp4)

![](ulearning1/boss-fight.mp4)

On a side note, I also experimented with foot inverse kinematics using a sphere trace.

![](ulearning1/feet-ik.mp4)
