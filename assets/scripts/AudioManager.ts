// 音频管理器
// 管理背景音乐播放、音量调节

import { _decorator, Component, AudioSource, AudioClip, director } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('AudioManager')
export class AudioManager extends Component {
  // 单例引用
  static instance: AudioManager | null = null;

  // 背景音乐片段（在编辑器中拖入音频文件）
  @property({ type: AudioClip })
  bgmClip: AudioClip | null = null;

  // 音量（0 ~ 1）
  private _volume: number = 0.7;

  // AudioSource 组件引用
  private _audioSource: AudioSource | null = null;

  onLoad() {
    AudioManager.instance = this;

    // 添加 AudioSource 组件
    this._audioSource = this.node.addComponent(AudioSource);
    this._audioSource.loop = true;
    this._audioSource.volume = this._volume;

    // 如果已设置音频片段，自动播放
    if (this.bgmClip) {
      this._audioSource.clip = this.bgmClip;
    }
  }

  onDestroy() {
    if (AudioManager.instance === this) {
      AudioManager.instance = null;
    }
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
    // 音量变化时通知 UI 刷新
    this.node.emit('volume-changed', this._volume);
  }

  // 增大音量
  increaseVolume(step: number = 0.05): void {
    this.volume = this._volume + step;
  }

  // 减小音量
  decreaseVolume(step: number = 0.05): void {
    this.volume = this._volume - step;
  }

  // ==================== 播放控制 ====================

  // 播放背景音乐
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

  // 停止背景音乐
  stopBGM(): void {
    if (this._audioSource) {
      this._audioSource.stop();
    }
  }

  // 暂停背景音乐
  pauseBGM(): void {
    if (this._audioSource) {
      this._audioSource.pause();
    }
  }

  // 恢复背景音乐
  resumeBGM(): void {
    if (this._audioSource) {
      this._audioSource.play();
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
