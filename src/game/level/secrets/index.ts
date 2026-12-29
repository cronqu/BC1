/**
 * The hidden mini games of a level. Each has a trigger that twinkles now and then; touching it
 * starts the game. Nothing bad happens in one: when it ends the player keeps what they caught,
 * and can try again after stepping away. The pause menu stops the level, so a game waits there.
 */
import { CONFIG } from '../../../config';
import type { LevelData, SecretData } from '../../../levels/types';
import { secretPayout } from '../../../levels/validate';
import { hiddenObjectTexture, padTexture, stickerTexture, twinkleTexture } from '../../art/secretArt';
import { audio } from '../../audio';
import { session } from '../../session';
import { EVENTS } from '../../shared';
import { overlaps } from '../context';
import { burst } from '../effects';
import type { GameHost, GamePlayer, MiniGame } from './base';
import { CatchGame } from './catch';
import { ChimeGame } from './chime';
import { TrailGame } from './trail';
import { faded } from '../../art/tiers';

interface Secret {
  data: SecretData;
  total: number;
  game: MiniGame;
  /** False after a try, until the player steps off the trigger. */
  armed: boolean;
  twinkle: Phaser.GameObjects.Image;
  clueMs: number;
}

export class Secrets {
  private list: Secret[] = [];
  private active: Secret | null = null;
  /** Set when a bonus coin takes the score to the target: the alert waits for the game to end. */
  private tipped = false;

  constructor(private scene: Phaser.Scene, level: LevelData) {
    // Races and the practice yard have none.
    for (const data of level.kind === 'world' ? (level.secrets ?? []) : []) {
      const total = secretPayout(data);
      const host: GameHost = {
        scene,
        total,
        paid: () => session.secretPaid(data.id),
        pay: (coins, x, y) => this.pay(data, total, coins, x, y),
      };
      const game =
        data.kind === 'chime' ? new ChimeGame(host, data) : data.kind === 'catch' ? new CatchGame(host, data) : new TrailGame(host, data);
      let clueY = data.y - 24;
      let clueX = data.x;
      if (data.kind === 'catch') {
        scene.add.image(data.x, data.y + 1, faded(scene, hiddenObjectTexture(scene, data.skin), 'hidden', level.theme)).setOrigin(0.5, 1).setDepth(9);
        clueX += 14;
        clueY = data.y - 36;
      } else if (data.kind === 'trail') {
        scene.add.image(data.x, data.y + 4, faded(scene, padTexture(scene, data.skin), 'hidden', level.theme)).setOrigin(0.5, 1).setDepth(9);
        clueY = data.y - 18;
      } else {
        clueX = data.chimes[0].x + 16;
        clueY = data.chimes[0].y - 18;
      }
      const twinkle = scene.add.image(clueX, clueY, twinkleTexture(scene)).setDepth(13).setVisible(false);
      // The first clue comes soon after arriving, and two secrets do not twinkle together.
      this.list.push({ data, total, game, armed: true, twinkle, clueMs: this.list.length * 900 });
      if (session.isSecretFinished(data.id)) {
        this.sticker(data);
        // A game saved before power-ups existed gets what it had already won.
        if (data.powerUp) session.grantPowerUp(data.powerUp);
      }
    }
  }

  /** While true, the thief alert waits: the game that reached the target is still finishing. */
  get holdsAlert(): boolean {
    return this.tipped && this.active !== null;
  }

  private sticker(data: SecretData): void {
    const x = data.kind === 'chime' ? data.chimes[data.chimes.length - 1].x + 30 : data.x + 24;
    const y = data.kind === 'chime' ? data.chimes[0].y - 30 : data.y - 30;
    this.scene.add.image(x, y, stickerTexture(this.scene)).setDepth(9).setScale(0.75);
  }

  private pay(data: SecretData, total: number, coins: number, x: number, y: number): void {
    const wasUnder = !session.reachedTarget();
    const paid = session.paySecret(data.id, coins, total);
    if (paid <= 0) return;
    if (wasUnder && session.reachedTarget()) this.tipped = true;
    audio.sfx('coin');
    // The coins fly up, one after another.
    for (let i = 0; i < paid; i++) {
      const coin = this.scene.add.image(x + (i - (paid - 1) / 2) * 20, y, 'coin').setDepth(18);
      this.scene.tweens.add({
        targets: coin,
        y: y - 56,
        alpha: 0,
        scale: 1.4,
        delay: i * 90,
        duration: 450,
        onComplete: () => coin.destroy(),
      });
    }
    if (session.secretPaid(data.id) >= total) this.found(data, x, y);
  }

  private found(data: SecretData, x: number, y: number): void {
    session.finishSecret(data.id, data.powerUp);
    audio.sfx('secretFound');
    this.scene.game.events.emit(EVENTS.toast, `Secret found! ${data.name}`);
    if (data.powerUp) {
      audio.sfx('powerUp');
      this.scene.game.events.emit(EVENTS.powerUp, data.powerUp);
    }
    burst(this.scene, 'spark', x, y - 20, 12, 52);
    this.sticker(data);
  }

  private onTrigger(data: SecretData, player: GamePlayer, grow = 0): boolean {
    const S = CONFIG.secrets;
    const w = S.triggerHalfWidth + grow;
    return overlaps(player.rect, { x: data.x - w, y: data.y - S.triggerReach, w: w * 2, h: S.triggerReach });
  }

  update(dt: number, player: GamePlayer): void {
    const ms = dt * 1000;
    for (const s of this.list) this.clue(s, ms);

    const playing = this.active;
    if (playing) {
      const { x1, x2 } = playing.game.span;
      const middle = player.rect.x + player.rect.w / 2;
      const far = middle < x1 - CONFIG.secrets.leavePx || middle > x2 + CONFIG.secrets.leavePx;
      if (far || !playing.game.update(ms, player)) this.abort();
      return;
    }
    for (const s of this.list) {
      if (!s.armed) {
        s.armed = !this.onTrigger(s.data, player, 30) && !s.game.touched?.(player);
        continue;
      }
      if (session.isSecretFinished(s.data.id)) continue;
      if (!this.onTrigger(s.data, player) && !s.game.touched?.(player)) continue;
      this.active = s;
      s.armed = false;
      this.tipped = false;
      audio.sfx('secretStart');
      s.game.start(player);
      return;
    }
  }

  /** A small star every few seconds, until the secret is finished. */
  private clue(s: Secret, ms: number): void {
    const S = CONFIG.secrets;
    s.clueMs += ms;
    const at = s.clueMs % S.twinkleEveryMs;
    const show = s !== this.active && at < S.twinkleMs && !session.isSecretFinished(s.data.id);
    s.twinkle.setVisible(show);
    if (show) {
      const k = Math.sin((at / S.twinkleMs) * Math.PI);
      s.twinkle.setScale(0.25 + k * 0.75).setAlpha(Math.min(1, k * 1.6)).setAngle((at / S.twinkleMs) * 90);
    }
  }

  /** Ends the game being played, keeping what was caught. Safe to call at any time. */
  abort(): void {
    const s = this.active;
    if (!s) return;
    this.active = null;
    this.tipped = false;
    s.game.stop();
    session.save('auto');
  }

  /** For the development test hooks. */
  get states() {
    return this.list.map((s) => ({
      id: s.data.id,
      kind: s.data.kind,
      x: s.data.x,
      y: s.data.y,
      playing: s === this.active,
      armed: s.armed,
      finished: session.isSecretFinished(s.data.id),
      paid: session.secretPaid(s.data.id),
      total: s.total,
      twinkle: s.twinkle.visible,
      twinkleAt: { x: s.twinkle.x, y: s.twinkle.y },
      game: s.game.state(),
    }));
  }
}
