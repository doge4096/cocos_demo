// 音频管理器
// 管理背景音乐播放、音量调节、音效（SFX）系统
// 素材放置：assets/resources/sounds/ 目录下，文件名即 SFX key

import { _decorator, Component, AudioSource, AudioClip, resources, director } from 'cc';
const { ccclass, property } = _decorator;

// SFX 注册表：key → resources 路径
// 用户只需将 MP3 文件放入 assets/resources/sounds/ 并在此注册即可
const SFX_REGISTRY: Record<string, string> = {
  explosion: 'sounds/explosion',           // 普通爆炸
  boss_explosion: 'sounds/boss_explosion', // Boss 爆炸
  shoot: 'sounds/shoot',                   // 玩家射击
};

@ccclass('AudioManager')
export class AudioManager extends Component {
  // 单例引用
  static instance: AudioManager | null = null;

  // 背景音乐片段（在编辑器中拖入音频文件）
  @property({ type: AudioClip })
  bgmClip: AudioClip | null = null;

  // 音量（0 ~ 1）
  private _volume: number = 0.7;
  private _sfxVolume: number = 0.6;

  // AudioSource 组件引用
  private _audioSource: AudioSource | null = null;

  // 已加载的音效缓存
  private _sfxClips: Map<string, AudioClip> = new Map();

  onLoad() {
    AudioManager.instance = this;

    // 添加 AudioSource 组件（BGM 用）
    this._audioSource = this.node.addComponent(AudioSource);
    this._audioSource.loop = true;
    this._audioSource.volume = this._volume;

    if (this.bgmClip) {
      this._audioSource.clip = this.bgmClip;
    }

    // 预加载所有注册的 SFX
    this._preloadAllSFX();
  }

  onDestroy() {
    if (AudioManager.instance === this) {
      AudioManager.instance = null;
    }
  }

  // ==================== 音效（SFX）系统 ====================

  // 预加载所有已注册的音效
  private _preloadAllSFX(): void {
    for (const [key, path] of Object.entries(SFX_REGISTRY)) {
      resources.load(path, AudioClip, (err, clip) => {
        if (!err && clip) {
          this._sfxClips.set(key, clip);
          console.log(`[音频] SFX "${key}" 加载成功`);
        } else {
          // 静默失败，游戏可正常运行（无此音效）
          console.log(`[音频] SFX "${key}" 未找到（可选，放入 assets/resources/${path}.mp3 即可启用）`);
        }
      });
    }
  }

  // 播放音效（通过 key 名称）
  playSFX(key: string, volume?: number): void {
    const clip = this._sfxClips.get(key);
    if (!clip || !this._audioSource) return;

    const vol = volume ?? this._sfxVolume;
    this._audioSource.playOneShot(clip, vol);
  }

  // 设置音效音量
  set sfxVolume(v: number) {
    this._sfxVolume = clamp(v, 0, 1);
  }

  get sfxVolume(): number {
    return this._sfxVolume;
  }

  // ==================== 音量控制 ====================

  get volume(): number {
    return this._volume;
  }

  set volume(v: number) {
    this._volume = clamp(v, 0, 1);
    if (this._audioSource) {
      this._audioSource.volume = this._volume;
    }
    this.node.emit('volume-changed', this._volume);
  }

  increaseVolume(step: number = 0.05): void {
    this.volume = this._volume + step;
  }

  decreaseVolume(step: number = 0.05): void {
    this.volume = this._volume - step;
  }

  // ==================== 播放控制 ====================

  playBGM(clip?: AudioClip): void {
    if (clip) {
      this.bgmClip = clip;
      if (this._audioSource) {
        this._audioSource.clip = clip;
      }
    }

    if (this._audioSource && this._audioSource.clip) {
      this._audioSource.play();
    }
  }

  stopBGM(): void {
    if (this._audioSource) {
      this._audioSource.stop();
    }
  }

  pauseBGM(): void {
    if (this._audioSource) {
      this._audioSource.pause();
    }
  }

  resumeBGM(): void {
    if (this._audioSource) {
      this._audioSource.play();
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
