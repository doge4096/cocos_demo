// GameManager 游戏管理器
// 管理游戏全局状态、分数、难度递增、敌机生成、道具生成、碰撞检测、暂停系统

import { _decorator, Component, Node, input, Input, KeyCode } from 'cc';
import { GAME_CONFIG } from './Config';
import { PlayerController } from './PlayerController';
import { EnemyController } from './EnemyController';
import { BulletController } from './BulletController';
import { PowerUpController, PowerUpType } from './PowerUpController';
import { AudioManager } from './AudioManager';
const { ccclass, property } = _decorator;

@ccclass('GameManager')
export class GameManager extends Component {
  // 单例引用（供其他组件在 update 中检查暂停状态）
  static instance: GameManager | null = null;

  // ---- 场景节点引用（由 MainScene 设置） ----
  @property({ type: Node })
  playerNode: Node | null = null;

  @property({ type: Node })
  enemyContainer: Node | null = null;

  @property({ type: Node })
  playerBulletContainer: Node | null = null;

  @property({ type: Node })
  enemyBulletContainer: Node | null = null;

  @property({ type: Node })
  powerUpContainer: Node | null = null;

  // ---- 游戏状态 ----
  private _score: number = 0;
  private _gameOver: boolean = false;
  private _isPaused: boolean = false;
  private _elapsedTime: number = 0;
  private _spawnTimer: number = 0;
  private _powerUpSpawnTimer: number = 0;
  private _nextPowerUpInterval: number = 0;

  // ---- 只读属性 ----
  get score(): number { return this._score; }
  get isGameOver(): boolean { return this._gameOver; }
  get isPaused(): boolean { return this._isPaused; }

  // ---- 难度参数 ----
  get currentSpawnInterval(): number {
    const interval = GAME_CONFIG.ENEMY_SPAWN_INTERVAL_BASE
      - GAME_CONFIG.ENEMY_SPAWN_INTERVAL_DECREASE * this._elapsedTime;
    return Math.max(GAME_CONFIG.ENEMY_SPAWN_INTERVAL_MIN, interval);
  }

  get currentBulletSpeed(): number {
    const speed = GAME_CONFIG.BULLET_SPEED_BASE
      + GAME_CONFIG.BULLET_SPEED_INCREASE * this._elapsedTime;
    return Math.min(GAME_CONFIG.BULLET_SPEED_MAX, speed);
  }

  get currentEnemySpeed(): number {
    const speed = GAME_CONFIG.ENEMY_SPEED_BASE
      + GAME_CONFIG.ENEMY_SPEED_INCREASE * this._elapsedTime;
    return Math.min(GAME_CONFIG.ENEMY_SPEED_MAX, speed);
  }

  get currentEnemyFireInterval(): number {
    const interval = GAME_CONFIG.ENEMY_FIRE_INTERVAL_BASE
      - GAME_CONFIG.ENEMY_FIRE_INTERVAL_DECREASE * this._elapsedTime;
    return Math.max(GAME_CONFIG.ENEMY_FIRE_INTERVAL_MIN, interval);
  }

  onLoad() {
    GameManager.instance = this;
  }

  start() {
    this._nextPowerUpInterval = this._randomPowerUpInterval();
    // 注册 ESC 暂停/恢复
    input.on(Input.EventType.KEY_DOWN, this._onKeyDown, this);
  }

  onDestroy() {
    if (GameManager.instance === this) {
      GameManager.instance = null;
    }
    input.off(Input.EventType.KEY_DOWN, this._onKeyDown, this);
  }

  update(deltaTime: number) {
    // 游戏结束或暂停时不更新游戏逻辑（但暂停时仍需响应按键在 _onKeyDown 中处理）
    if (this._gameOver || this._isPaused) return;

    // 累计游戏时间
    this._elapsedTime += deltaTime;

    // 同步参数到玩家
    this._syncPlayerParams();

    // 敌机生成
    this._spawnTimer += deltaTime;
    if (this._spawnTimer >= this.currentSpawnInterval) {
      this._spawnTimer = 0;
      this._spawnEnemy();
    }

    // 道具生成
    this._powerUpSpawnTimer += deltaTime;
    if (this._powerUpSpawnTimer >= this._nextPowerUpInterval) {
      this._powerUpSpawnTimer = 0;
      this._nextPowerUpInterval = this._randomPowerUpInterval();
      this._spawnPowerUp();
    }

    // 碰撞检测
    this._checkCollisions();
  }

  // ==================== 暂停系统 ====================

  togglePause(): void {
    if (this._gameOver) return;

    this._isPaused = !this._isPaused;

    if (this._isPaused) {
      // 暂停背景音乐
      const audioMgr = AudioManager.instance;
      if (audioMgr) audioMgr.pauseBGM();
    } else {
      // 恢复背景音乐
      const audioMgr = AudioManager.instance;
      if (audioMgr) audioMgr.resumeBGM();
    }

    // 通知 UI 切换暂停面板
    this.node.emit('pause-toggled', this._isPaused);
  }

  // 全局键盘事件（ESC 暂停、音量调节）
  private _onKeyDown(event: any): void {
    switch (event.keyCode) {
      case KeyCode.ESCAPE:
        this.togglePause();
        break;
      case KeyCode.ARROW_LEFT:
        if (this._isPaused) {
          AudioManager.instance?.decreaseVolume(0.05);
        }
        break;
      case KeyCode.ARROW_RIGHT:
        if (this._isPaused) {
          AudioManager.instance?.increaseVolume(0.05);
        }
        break;
      default:
        break;
    }
  }

  // ==================== 生成逻辑 ====================

  private _spawnEnemy(): void {
    if (!this.enemyContainer) return;

    const range = GAME_CONFIG.ENEMY_SPAWN_X_RANGE;
    const randomX = (Math.random() - 0.5) * 2 * range;

    const enemyNode = new Node('Enemy');
    const enemyCtrl = enemyNode.addComponent(EnemyController);
    enemyCtrl.speed = this.currentEnemySpeed;
    enemyCtrl.fireInterval = this.currentEnemyFireInterval;
    enemyCtrl.enemyBulletContainer = this.enemyBulletContainer;

    enemyNode.setPosition(randomX, GAME_CONFIG.ENEMY_SPAWN_Y, 0);
    enemyNode.setParent(this.enemyContainer);
  }

  private _spawnPowerUp(): void {
    if (!this.powerUpContainer) return;

    const type = Math.random() < 0.5 ? PowerUpType.BLUE : PowerUpType.RED;

    const range = GAME_CONFIG.ENEMY_SPAWN_X_RANGE * 0.8;
    const randomX = (Math.random() - 0.5) * 2 * range;

    const powerUpNode = new Node('PowerUp');
    const powerUpCtrl = powerUpNode.addComponent(PowerUpController);
    powerUpCtrl.init(type);

    powerUpNode.setPosition(randomX, GAME_CONFIG.ENEMY_SPAWN_Y, 0);
    powerUpNode.setParent(this.powerUpContainer);
  }

  private _randomPowerUpInterval(): number {
    const min = GAME_CONFIG.POWERUP_SPAWN_MIN;
    const max = GAME_CONFIG.POWERUP_SPAWN_MAX;
    return min + Math.random() * (max - min);
  }

  // ==================== 碰撞检测 ====================

  private _checkCollisions(): void {
    this._checkPlayerBulletsVsEnemies();
    this._checkEnemyBulletsVsPlayer();
    this._checkPlayerVsPowerUps();
    this._checkEnemiesVsPlayer();
  }

  private _checkPlayerBulletsVsEnemies(): void {
    if (!this.playerBulletContainer || !this.enemyContainer) return;

    const bullets = this.playerBulletContainer.children;
    const enemies = this.enemyContainer.children;

    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i];
      if (!bullet || !bullet.isValid) continue;
      const bulletCtrl = bullet.getComponent(BulletController);
      if (!bulletCtrl) continue;
      const bulletBox = bulletCtrl.getBoundingBox();

      for (let j = enemies.length - 1; j >= 0; j--) {
        const enemy = enemies[j];
        if (!enemy || !enemy.isValid) continue;
        const enemyCtrl = enemy.getComponent(EnemyController);
        if (!enemyCtrl) continue;

        if (this._aabbCollision(bulletBox, enemyCtrl.getBoundingBox())) {
          bullet.destroy();
          enemy.destroy();
          this._score += 10;
          break;
        }
      }
    }
  }

  private _checkEnemyBulletsVsPlayer(): void {
    if (!this.enemyBulletContainer || !this.playerNode) return;

    const playerCtrl = this.playerNode.getComponent(PlayerController);
    if (!playerCtrl) return;
    const playerBox = playerCtrl.getBoundingBox();
    const bullets = this.enemyBulletContainer.children;

    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i];
      if (!bullet || !bullet.isValid) continue;
      const bulletCtrl = bullet.getComponent(BulletController);
      if (!bulletCtrl) continue;

      if (this._aabbCollision(playerBox, bulletCtrl.getBoundingBox())) {
        this._triggerGameOver();
        return;
      }
    }
  }

  private _checkPlayerVsPowerUps(): void {
    if (!this.powerUpContainer || !this.playerNode) return;

    const playerCtrl = this.playerNode.getComponent(PlayerController);
    if (!playerCtrl) return;
    const playerBox = playerCtrl.getBoundingBox();
    const powerUps = this.powerUpContainer.children;

    for (let i = powerUps.length - 1; i >= 0; i--) {
      const pu = powerUps[i];
      if (!pu || !pu.isValid) continue;
      const puCtrl = pu.getComponent(PowerUpController);
      if (!puCtrl) continue;

      if (this._aabbCollision(playerBox, puCtrl.getBoundingBox())) {
        this._applyPowerUp(playerCtrl, puCtrl.powerUpType);
        pu.destroy();
      }
    }
  }

  private _checkEnemiesVsPlayer(): void {
    if (!this.enemyContainer || !this.playerNode) return;

    const playerCtrl = this.playerNode.getComponent(PlayerController);
    if (!playerCtrl) return;
    const playerBox = playerCtrl.getBoundingBox();
    const enemies = this.enemyContainer.children;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!enemy || !enemy.isValid) continue;
      const enemyCtrl = enemy.getComponent(EnemyController);
      if (!enemyCtrl) continue;

      if (this._aabbCollision(playerBox, enemyCtrl.getBoundingBox())) {
        this._triggerGameOver();
        return;
      }
    }
  }

  // ==================== 道具效果 ====================

  private _applyPowerUp(playerCtrl: PlayerController, type: PowerUpType): void {
    switch (type) {
      case PowerUpType.BLUE: {
        const applied = playerCtrl.applyBluePowerUp();
        if (applied) {
          console.log(`[道具] 蓝色——射速提升 (${playerCtrl.bluePowerUpStacks}/${GAME_CONFIG.BLUE_POWERUP_MAX_STACKS})，间隔：${playerCtrl.currentFireInterval.toFixed(3)}s`);
        }
        break;
      }
      case PowerUpType.RED: {
        const applied = playerCtrl.applyRedPowerUp();
        if (applied) {
          const size = playerCtrl.currentBulletSize;
          console.log(`[道具] 红色——子弹增大 (${playerCtrl.redPowerUpStacks}/${GAME_CONFIG.RED_POWERUP_MAX_STACKS})，尺寸：${size.width.toFixed(0)}x${size.height.toFixed(0)}`);
        }
        break;
      }
    }
  }

  // ==================== 辅助方法 ====================

  private _aabbCollision(
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number }
  ): boolean {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2
        && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  }

  private _syncPlayerParams(): void {
    if (!this.playerNode) return;
    const playerCtrl = this.playerNode.getComponent(PlayerController);
    if (playerCtrl) {
      playerCtrl.currentBulletSpeed = this.currentBulletSpeed;
    }
  }

  private _triggerGameOver(): void {
    this._gameOver = true;
    console.log('游戏结束！最终分数：', this._score);
    this.node.emit('game-over', this._score);
  }

  // ==================== 公开方法 ====================

  addScore(points: number): void {
    this._score += points;
  }

  reset(): void {
    this._score = 0;
    this._gameOver = false;
    this._isPaused = false;
    this._elapsedTime = 0;
    this._spawnTimer = 0;
    this._powerUpSpawnTimer = 0;
    this._nextPowerUpInterval = this._randomPowerUpInterval();

    if (this.enemyContainer) this.enemyContainer.removeAllChildren();
    if (this.playerBulletContainer) this.playerBulletContainer.removeAllChildren();
    if (this.enemyBulletContainer) this.enemyBulletContainer.removeAllChildren();
    if (this.powerUpContainer) this.powerUpContainer.removeAllChildren();

    if (this.playerNode) {
      this.playerNode.setPosition(0, GAME_CONFIG.PLAYER_INITIAL_Y, 0);
      const playerCtrl = this.playerNode.getComponent(PlayerController);
      if (playerCtrl) {
        playerCtrl.bluePowerUpStacks = 0;
        playerCtrl.redPowerUpStacks = 0;
      }
    }

    // 确保音频恢复
    AudioManager.instance?.resumeBGM();
  }
}
