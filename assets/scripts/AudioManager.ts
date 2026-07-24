// 音频管理器
// 管理背景音乐播放、音量调节、音效（SFX）系统
//
// 【素材放置】
//   assets/resources/sounds/bgm.mp3          — 背景音乐
//   assets/resources/sounds/explosion.mp3     — 普通爆炸
//   assets/resources/sounds/boss_explosion.mp3 — Boss 爆炸
//   assets/resources/sounds/shoot.mp3         — 射击
//
// 【参数修改】
//   所有音频参数在 Config.ts 的"音频配置"区域：
//   - BGM_VOLUME / SFX_VOLUME / SFX_SHOOT_VOLUME 等

import { _decorator, Component, AudioSource, AudioClip, resources } from 'cc';
import { GAME_CONFIG } from './Config';
const { ccclass } = _decorator;

// SFX 注册表：key → resources 路径（不含扩展名）
// 新增音效只需在此加一行，然后在 Config.ts 调音量
const SFX_REGISTRY: Record<string, string> = {
  explosion: 'sounds/explosion',           // 普通爆炸
  boss_explosion: 'sounds/boss_explosion', // Boss 爆炸
  shoot: 'sounds/shoot',                   // 玩家射击
  win: 'sounds/win',                       // 游戏胜利
  lose: 'sounds/lose',                     // 游戏失败
  player_hurt: 'sounds/player_hurt',       // 玩家受伤
  powerup_pickup: 'sounds/powerup_pickup',   // 拾取道具
  heal: 'sounds/heal',                       // 回血
};

@ccclass('AudioManager')
export class AudioManager extends Component {
  static instance: AudioManager | null = null;

  // 用户调节的主音量倍率（暂停面板 ← → 控制，默认 1 = 100%）
  private _masterVolume: number = 1.0;
  // AudioSource 组件引用（BGM + SFX 共用）
  private _audioSource: AudioSource | null = null;
  // 已加载的音效缓存
  private _sfxClips: Map<string, AudioClip> = new Map();
  // BGM Clip 缓存
  private _normalBgmClip: AudioClip | null = null;
  private _bossBgmClip: AudioClip | null = null;
  private _isBossBgm: boolean = false;

  onLoad() {
    AudioManager.instance = this;

    this._audioSource = this.node.addComponent(AudioSource);
    this._audioSource.loop = true;

    // 预加载 BGM
    this._loadBGM();
    // 预加载 Boss BGM
    this._loadBossBGM();
    // 预加载所有 SFX
    this._preloadAllSFX();
  }

  // 根据当前 BGM 类型 + 主音量算出实际音量
  private _applyVolume(): void {
    if (!this._audioSource) return;
    const base = this._isBossBgm ? GAME_CONFIG.BOSS_BGM_VOLUME : GAME_CONFIG.BGM_VOLUME;
    this._audioSource.volume = clamp(base * this._masterVolume, 0, 1);
  }

  onDestroy() {
    if (AudioManager.instance === this) {
      AudioManager.instance = null;
    }
  }

  // ==================== BGM 加载（从 resources） ====================

  private _loadBGM(): void {
    resources.load(GAME_CONFIG.BGM_PATH, AudioClip, (err, clip) => {
      if (!err && clip) {
        this._normalBgmClip = clip;
        // 如果 Boss BGM 正在播放，不要覆盖（等切换时再处理）
        if (!this._isBossBgm) {
          this._audioSource!.clip = clip;
          this._applyVolume();
          this._audioSource!.play();
        }
        console.log('[音频] BGM 加载成功');
      } else {
        console.log(`[音频] BGM 未找到（可选，放入 assets/resources/${GAME_CONFIG.BGM_PATH}.mp3 即可启用）`);
      }
    });
  }

  // 预加载 Boss BGM
  private _loadBossBGM(): void {
    resources.load(GAME_CONFIG.BOSS_BGM_PATH, AudioClip, (err, clip) => {
      if (!err && clip) {
        this._bossBgmClip = clip;
        console.log('[音频] Boss BGM 加载成功');
      } else {
        console.log(`[音频] Boss BGM 未找到（可选，放入 assets/resources/${GAME_CONFIG.BOSS_BGM_PATH}.mp3 即可启用）`);
      }
    });
  }

  // 切换到 Boss BGM
  switchToBossBGM(): void {
    if (!this._audioSource || !this._bossBgmClip) return;
    if (this._isBossBgm) return;
    this._isBossBgm = true;
    this._audioSource.stop();                 // 先停止当前 BGM
    this._audioSource.clip = this._bossBgmClip;
    this._applyVolume();
    this._audioSource.play();
    console.log('[音频] 切换到 Boss BGM');
  }

  // 切换回普通 BGM
  switchToNormalBGM(): void {
    if (!this._audioSource) return;
    if (!this._isBossBgm) return;
    this._isBossBgm = false;
    this._audioSource.stop();
    if (this._normalBgmClip) {
      this._audioSource.clip = this._normalBgmClip;
      this._applyVolume(); // Config 基础值 × 用户倍率
      this._audioSource.play();
    }
    console.log('[音频] 切换回普通 BGM');
  }

  // ==================== 音效（SFX）系统 ====================

  private _preloadAllSFX(): void {
    for (const [key, path] of Object.entries(SFX_REGISTRY)) {
      resources.load(path, AudioClip, (err, clip) => {
        if (!err && clip) {
          this._sfxClips.set(key, clip);
          console.log(`[音频] SFX "${key}" 加载成功`);
        } else {
          console.log(`[音频] SFX "${key}" 未找到（可选，放入 assets/resources/${path}.mp3 即可启用）`);
        }
      });
    }
  }

  // 播放音效
  playSFX(key: string, volume?: number): void {
    const clip = this._sfxClips.get(key);
    if (!clip || !this._audioSource) return;
    const vol = volume ?? GAME_CONFIG.SFX_VOLUME;
    this._audioSource.playOneShot(clip, vol);
  }

  // ==================== BGM 播放控制 ====================

  playBGM(): void {
    if (this._audioSource && this._audioSource.clip) {
      this._audioSource.play();
    }
  }

  stopBGM(): void {
    if (this._audioSource) this._audioSource.stop();
  }

  pauseBGM(): void {
    if (this._audioSource) this._audioSource.pause();
  }

  resumeBGM(): void {
    if (this._audioSource) this._audioSource.play();
  }

  // ==================== 音量控制（暂停面板 ← → 调节） ====================

  get volume(): number {
    return this._masterVolume;
  }

  set volume(v: number) {
    this._masterVolume = clamp(v, 0, 1);
    this._applyVolume(); // 实时生效
    this.node.emit('volume-changed', this._masterVolume);
  }

  increaseVolume(step: number = 0.05): void {
    this.volume = this._masterVolume + step;
  }

  decreaseVolume(step: number = 0.05): void {
    this.volume = this._masterVolume - step;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
