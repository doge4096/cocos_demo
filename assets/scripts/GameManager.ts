// GameManager 游戏管理器
// 管理游戏全局状态、关卡切换、分数等

import { _decorator, Component } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('GameManager')
export class GameManager {
  private static _instance: GameManager | null = null;

  // 单例模式
  static getInstance(): GameManager {
    if (!this._instance) {
      this._instance = new GameManager();
    }
    return this._instance;
  }

  // 游戏状态
  private _score: number = 0;

  get score(): number {
    return this._score;
  }

  addScore(points: number): void {
    this._score += points;
  }

  reset(): void {
    this._score = 0;
  }
}
