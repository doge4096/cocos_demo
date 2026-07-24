// GameManager 游戏管理器
// 管理游戏全局状态、分数、难度递增
// 敌机分阶段生成、Boss 调度（每30s一个，共3个）
// 碰撞检测（含HP系统）、道具生成、暂停系统

import { _decorator, Component, Node, input, Input, KeyCode, Vec3 } from 'cc';
import { GAME_CONFIG } from './Config';
import { PlayerController } from './PlayerController';
import { EnemyController, EnemyType } from './EnemyController';
import { BulletController } from './BulletController';
import { BossController, BossId } from './BossController';
import { PowerUpController, PowerUpType } from './PowerUpController';
import { AudioManager } from './AudioManager';
const { ccclass, property } = _decorator;

// Boss 调度状态
enum BossSchedulingState {
  IDLE = 'idle',           // 等待计时
  WARNING = 'warning',     // 显示警告文字
  ACTIVE = 'active',       // Boss 战斗中
  COOLDOWN = 'cooldown',   // Boss 击败后冷却
}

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

  @property({ type: Node })
  bossContainer: Node | null = null;

  // 屏幕实际尺寸（由 MainScene 设置，用于适配）
  screenW: number = GAME_CONFIG.DESIGN_WIDTH;
  screenH: number = GAME_CONFIG.DESIGN_HEIGHT;
  get screenHalfW(): number { return this.screenW / 2; }
  get screenHalfH(): number { return this.screenH / 2; }

  // 速度缩放因子（屏幕高度相对于设计高度 640 的比例）
  get speedScale(): number { return this.screenH / GAME_CONFIG.DESIGN_HEIGHT; }

  // ---- 游戏状态 ----
  private _gameStarted: boolean = false;    // 由 MainScene 设置
  private _score: number = 0;
  private _gameOver: boolean = false;
  private _isPaused: boolean = false;
  private _elapsedTime: number = 0;
  private _spawnTimer: number = 0;

  // ---- 蓝色道具固定掉落调度 ----
  // 阶段：0=等待20秒，1=等待Boss1死后20秒，2=等待Boss2死后20秒，3=全部掉完
  private _blueDropPhase: number = 0;
  private _blueDropTimer: number = 0;

  // ---- Boss 调度状态 ----
  private _bossSchedulingState: BossSchedulingState = BossSchedulingState.IDLE;
  private _bossesSpawned: number = 0;       // 已生成的 Boss 数量（0~3）
  private _bossesDefeated: number = 0;      // 已击败的 Boss 数量
  private _bossWarningTimer: number = 0;    // 警告计时器
  private _bossCooldownTimer: number = 0;   // 冷却计时器
  private _activeBossNode: Node | null = null; // 当前活跃的 Boss 节点

  // ---- 只读属性 ----
  get score(): number { return this._score; }
  get isGameOver(): boolean { return this._gameOver; }
  get isPaused(): boolean { return !this._gameStarted || this._isPaused; }
  get elapsedTime(): number { return this._elapsedTime; }
  get bossesDefeated(): number { return this._bossesDefeated; }

  // ---- 难度参数 ----
  get currentSpawnInterval(): number {
    const interval = GAME_CONFIG.ENEMY_SPAWN_INTERVAL_BASE
      - GAME_CONFIG.ENEMY_SPAWN_INTERVAL_DECREASE * this._elapsedTime;
    return Math.max(GAME_CONFIG.ENEMY_SPAWN_INTERVAL_MIN, interval);
  }

  get currentBulletSpeed(): number {
    const speed = (GAME_CONFIG.BULLET_SPEED_BASE
      + GAME_CONFIG.BULLET_SPEED_INCREASE * this._elapsedTime) * this.speedScale;
    return Math.min(GAME_CONFIG.BULLET_SPEED_MAX * this.speedScale, speed);
  }

  get currentEnemySpeed(): number {
    const speed = (GAME_CONFIG.ENEMY_SPEED_BASE
      + GAME_CONFIG.ENEMY_SPEED_INCREASE * this._elapsedTime) * this.speedScale;
    return Math.min(GAME_CONFIG.ENEMY_SPEED_MAX * this.speedScale, speed);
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
    // 游戏未开始、结束或暂停时不更新游戏逻辑
    if (!this._gameStarted || this._gameOver || this._isPaused) return;

    // 累计游戏时间
    this._elapsedTime += deltaTime;

    // 同步参数到玩家
    this._syncPlayerParams();

    // Boss 调度状态机
    this._updateBossScheduling(deltaTime);

    // 敌机生成（Boss 战时减少生成）
    this._updateEnemySpawning(deltaTime);

    // 蓝色道具固定时机掉落
    this._updateBlueDropSchedule(deltaTime);

    // 碰撞检测
    this._checkCollisions();
  }

  // ==================== Boss 调度状态机 ====================

  private _updateBossScheduling(deltaTime: number): void {
    // 已生成全部 3 个 Boss 则不再继续
    if (this._bossesSpawned >= GAME_CONFIG.BOSS_COUNT) return;

    // 基于绝对游戏时间计算下一个 Boss 的出现时刻
    const nextBossTime = (this._bossesSpawned + 1) * GAME_CONFIG.BOSS_SPAWN_INTERVAL;

    switch (this._bossSchedulingState) {
      case BossSchedulingState.IDLE:
        // 到达警告时间点（Boss 出现前 3 秒）
        if (this._elapsedTime >= nextBossTime - GAME_CONFIG.BOSS_WARNING_DURATION) {
          this._bossSchedulingState = BossSchedulingState.WARNING;
          this._bossWarningTimer = 0;
          this.node.emit('boss-warning', true);
        }
        break;

      case BossSchedulingState.WARNING:
        this._bossWarningTimer += deltaTime;
        if (this._bossWarningTimer >= GAME_CONFIG.BOSS_WARNING_DURATION) {
          this.node.emit('boss-warning', false);
          this._spawnBoss();
          this._bossSchedulingState = BossSchedulingState.ACTIVE;
          // 切换到 Boss 战 BGM
          AudioManager.instance?.switchToBossBGM();
        }
        break;

      case BossSchedulingState.ACTIVE:
        // Boss 在自身 update 中运行，等待被击败事件
        if (!this._activeBossNode || !this._activeBossNode.isValid) {
          this._bossSchedulingState = BossSchedulingState.COOLDOWN;
          this._bossCooldownTimer = 0;
          AudioManager.instance?.switchToNormalBGM();
        }
        break;

      case BossSchedulingState.COOLDOWN:
        this._bossCooldownTimer += deltaTime;
        if (this._bossCooldownTimer >= GAME_CONFIG.BOSS_COOLDOWN) {
          this._bossSchedulingState = BossSchedulingState.IDLE;
        }
        break;
    }
  }

  // 生成 Boss
  private _spawnBoss(): void {
    if (!this.bossContainer) return;

    const bossNum = this._bossesSpawned + 1;
    const bossId: BossId = bossNum as BossId;

    const bossNode = new Node(`Boss_${bossNum}`);
    const bossCtrl = bossNode.addComponent(BossController);
    bossCtrl.enemyBulletContainer = this.enemyBulletContainer;

    // 初始位置：屏幕顶部中央
    bossNode.setPosition(0, this.screenH * 0.39, 0);
    bossNode.setParent(this.bossContainer);

    // 初始化 Boss 参数
    bossCtrl.init(bossId);

    // 监听 Boss 被击败事件
    bossNode.on('boss-defeated', this._onBossDefeated, this);

    this._activeBossNode = bossNode;
    this._bossesSpawned++;
  }

  // Boss 被击败回调
  private _onBossDefeated(_bossId: BossId, bossPos: Vec3): void {
    // 加分
    this._score += GAME_CONFIG.BOSS_SCORE;

    // 掉落红色道具（在 Boss 位置）
    this._spawnPowerUp(PowerUpType.RED, bossPos.x, bossPos.y);

    // 掉落 2 颗爱心道具
    const count = GAME_CONFIG.BOSS_HEART_DROP_COUNT;
    for (let i = 0; i < count; i++) {
      const offsetX = (i - (count - 1) / 2) * 40; // 爱心水平分散
      this._spawnPowerUp(PowerUpType.HEART, bossPos.x + offsetX, bossPos.y - 20);
    }

    // 更新状态
    this._bossesDefeated++;
    this._activeBossNode = null;
    this._bossSchedulingState = BossSchedulingState.COOLDOWN;
    this._bossCooldownTimer = 0;

    // 切换回普通 BGM
    AudioManager.instance?.switchToNormalBGM();

    // 提升玩家血量上限
    const playerCtrl = this.playerNode?.getComponent(PlayerController);
    if (playerCtrl) {
      playerCtrl.increaseMaxHp();
    }

    console.log(`[Boss] Boss ${_bossId} 被击败！已击败 ${this._bossesDefeated}/${GAME_CONFIG.BOSS_COUNT}，当前阶段：${this._bossesDefeated + 1}，玩家血量上限：${playerCtrl?.maxHp}`);

    // 全部 Boss 击败 → 游戏胜利
    if (this._bossesDefeated >= GAME_CONFIG.BOSS_COUNT) {
      this._gameOver = true;
      AudioManager.instance?.switchToNormalBGM();
      AudioManager.instance?.stopBGM();
      AudioManager.instance?.playSFX('win', GAME_CONFIG.SFX_WIN_VOLUME);
      console.log('🎉 游戏胜利！所有 Boss 已被击败！');
      this.node.emit('game-win', this._score);
    }
  }

  // ==================== 敌机生成（阶段累积叠加） ====================
  // 阶段1：仅类型1          阶段2：类型1+2       阶段3：类型1+2+3
  // 阶段2/3 逐步降低生成频率（间隔倍率在 Config.ts 调整）

  private _updateEnemySpawning(deltaTime: number): void {
    // 计算有效生成间隔
    let multiplier = 1.0;
    if (this._bossesDefeated >= 2) {
      multiplier = GAME_CONFIG.PHASE3_SPAWN_MULTIPLIER;
    } else if (this._bossesDefeated >= 1) {
      multiplier = GAME_CONFIG.PHASE2_SPAWN_MULTIPLIER;
    }
    // Boss 战中再翻倍
    if (this._bossSchedulingState === BossSchedulingState.ACTIVE) {
      multiplier *= 2;
    }

    const effectiveInterval = this.currentSpawnInterval * multiplier;
    this._spawnTimer += deltaTime;
    if (this._spawnTimer < effectiveInterval) return;
    this._spawnTimer = 0;

    // 从可用类型中随机选一个生成（累积叠加）
    const availableTypes: EnemyType[] = [EnemyType.NORMAL]; // 阶段1 始终存在
    if (this._bossesDefeated >= 1) availableTypes.push(EnemyType.SLOW_FAN);  // 阶段2 叠加
    if (this._bossesDefeated >= 2) availableTypes.push(EnemyType.ARC_SMALL); // 阶段3 叠加

    const chosen = availableTypes[Math.floor(Math.random() * availableTypes.length)];
    this._spawnEnemyByType(chosen);
  }

  // 按类型生成敌机（使用屏幕实际尺寸）
  private _spawnEnemyByType(type: EnemyType): void {
    if (!this.enemyContainer) return;

    // 基于实际屏幕计算生成范围
    const spawnRangeX = this.screenW * 0.44;  // 适配不同屏幕
    const spawnY = this.screenH * 0.55;        // 屏幕顶部外

    switch (type) {
      case EnemyType.NORMAL: {
        const randomX = (Math.random() - 0.5) * 2 * spawnRangeX;
        const enemyNode = new Node('Enemy_Normal');
        const enemyCtrl = enemyNode.addComponent(EnemyController);
        enemyCtrl.enemyBulletContainer = this.enemyBulletContainer;
        enemyCtrl.init(EnemyType.NORMAL, this.currentEnemySpeed, this.currentEnemyFireInterval);
        enemyNode.setPosition(randomX, spawnY, 0);
        enemyNode.setParent(this.enemyContainer);
        break;
      }
      case EnemyType.SLOW_FAN: {
        const randomX = (Math.random() - 0.5) * 2 * spawnRangeX;
        const enemyNode = new Node('Enemy_SlowFan');
        const enemyCtrl = enemyNode.addComponent(EnemyController);
        enemyCtrl.enemyBulletContainer = this.enemyBulletContainer;
        enemyCtrl.init(EnemyType.SLOW_FAN);
        enemyNode.setPosition(randomX, spawnY, 0);
        enemyNode.setParent(this.enemyContainer);
        break;
      }
      case EnemyType.ARC_SMALL: {
        const randomY = (Math.random() - 0.5) * this.screenH * 0.8;
        const fromLeft = Math.random() > 0.5;
        const spawnX = fromLeft ? -this.screenHalfW - 50 : this.screenHalfW + 50;
        const enemyNode = new Node('Enemy_ArcSmall');
        const enemyCtrl = enemyNode.addComponent(EnemyController);
        enemyCtrl.init(EnemyType.ARC_SMALL);
        enemyNode.setPosition(spawnX, randomY, 0);
        enemyNode.setParent(this.enemyContainer);
        break;
      }
    }
  }

  // ==================== 道具生成 ====================

  // 蓝色道具固定时机掉落（共 3 次）
  private _updateBlueDropSchedule(deltaTime: number): void {
    if (this._blueDropPhase >= 3) return; // 全部掉完

    switch (this._blueDropPhase) {
      case 0:
        // 第一个蓝色道具：20 秒时掉落
        if (this._elapsedTime >= GAME_CONFIG.BLUE_DROP1_TIME) {
          this._spawnPowerUp(PowerUpType.BLUE);
          this._blueDropPhase = 1;
          this._blueDropTimer = 0;
        }
        break;

      case 1:
        // 第二个蓝色道具：Boss1 死亡后 20 秒
        if (this._bossesDefeated >= 1) {
          this._blueDropTimer += deltaTime;
          if (this._blueDropTimer >= GAME_CONFIG.BLUE_DROP_DELAY_AFTER_BOSS) {
            this._spawnPowerUp(PowerUpType.BLUE);
            this._blueDropPhase = 2;
            this._blueDropTimer = 0;
          }
        }
        break;

      case 2:
        // 第三个蓝色道具：Boss2 死亡后 20 秒
        if (this._bossesDefeated >= 2) {
          this._blueDropTimer += deltaTime;
          if (this._blueDropTimer >= GAME_CONFIG.BLUE_DROP_DELAY_AFTER_BOSS) {
            this._spawnPowerUp(PowerUpType.BLUE);
            this._blueDropPhase = 3;
          }
        }
        break;
    }
  }

  // 生成道具（通用方法）
  private _spawnPowerUp(type: PowerUpType, x?: number, y?: number): void {
    if (!this.powerUpContainer) return;

    const nodeName = type === PowerUpType.BLUE ? 'PowerUp_Blue'
      : type === PowerUpType.RED ? 'PowerUp_Red'
      : 'PowerUp_Heart';

    const spawnX = x !== undefined ? x : (Math.random() - 0.5) * 2 * GAME_CONFIG.ENEMY_SPAWN_X_RANGE * 0.8;
    const spawnY = y !== undefined ? y : GAME_CONFIG.ENEMY_SPAWN_Y;

    const powerUpNode = new Node(nodeName);
    const powerUpCtrl = powerUpNode.addComponent(PowerUpController);
    powerUpCtrl.init(type);

    powerUpNode.setPosition(spawnX, spawnY, 0);
    powerUpNode.setParent(this.powerUpContainer);
  }

  // ==================== 暂停系统 ====================

  togglePause(): void {
    if (!this._gameStarted || this._gameOver) return;

    this._isPaused = !this._isPaused;

    if (this._isPaused) {
      const audioMgr = AudioManager.instance;
      if (audioMgr) audioMgr.pauseBGM();
    } else {
      const audioMgr = AudioManager.instance;
      if (audioMgr) audioMgr.resumeBGM();
    }

    this.node.emit('pause-toggled', this._isPaused);
  }

  // 全局键盘事件（ESC 暂停、音量调节）
  private _onKeyDown(event: any): void {
    switch (event.keyCode) {
      case KeyCode.ESCAPE:
        if (this._gameOver) {
          this.node.emit('return-to-menu');
        } else {
          this.togglePause();
        }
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

  // ==================== 碰撞检测 ====================

  private _checkCollisions(): void {
    this._checkPlayerBulletsVsEnemies();
    this._checkPlayerBulletsVsBoss();
    this._checkEnemyBulletsVsPlayer();
    this._checkPlayerVsPowerUps();
    this._checkEnemiesVsPlayer();
    this._checkBossesVsPlayer();
  }

  // 玩家子弹 vs 敌机（含 HP 系统）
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
          const killed = enemyCtrl.takeDamage(bulletCtrl.power || 1);
          if (killed) {
            this._score += 10;
            // 1% 概率掉落爱心
            if (Math.random() < GAME_CONFIG.HEART_DROP_CHANCE) {
              const ePos = enemy.position;
              this._spawnPowerUp(PowerUpType.HEART, ePos.x, ePos.y);
            }
          }
          break; // 子弹命中后销毁，跳出内层循环
        }
      }
    }
  }

  // 玩家子弹 vs Boss
  private _checkPlayerBulletsVsBoss(): void {
    if (!this.playerBulletContainer || !this.bossContainer) return;
    if (!this._activeBossNode || !this._activeBossNode.isValid) return;

    const bossCtrl = this._activeBossNode.getComponent(BossController);
    if (!bossCtrl) return;
    const bossBox = bossCtrl.getBoundingBox();

    const bullets = this.playerBulletContainer.children;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i];
      if (!bullet || !bullet.isValid) continue;
      const bulletCtrl = bullet.getComponent(BulletController);
      if (!bulletCtrl) continue;

      if (this._aabbCollision(bossBox, bulletCtrl.getBoundingBox())) {
        bullet.destroy();
        const killed = bossCtrl.takeDamage(bulletCtrl.power || 1);
        if (killed) {
          // Boss 已在 _onDeath 中自行销毁，这里只需清空引用
          this._activeBossNode = null;
        }
        // 每颗子弹只命中一次
        break;
      }
    }
  }

  // 敌机/Boss 子弹 vs 玩家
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
        bullet.destroy();
        const killed = playerCtrl.takeDamage();
        if (killed) {
          this._triggerGameOver();
          return;
        }
        // 未死亡：进入无敌状态，不继续检查本次碰撞
        continue;
      }
    }
  }

  // 玩家 vs 道具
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
        if (puCtrl.powerUpType === PowerUpType.HEART) {
          const applied = playerCtrl.applyHeart();
          if (!applied) continue; // 血量已满，不拾取
          AudioManager.instance?.playSFX('heal', GAME_CONFIG.SFX_HEAL_VOLUME);
        } else {
          this._applyPowerUp(playerCtrl, puCtrl.powerUpType);
          AudioManager.instance?.playSFX('powerup_pickup', GAME_CONFIG.SFX_POWERUP_VOLUME);
        }
        pu.active = false;               // 立即隐藏
        pu.removeFromParent();            // 立即从容器移除
        pu.destroy();
      }
    }
  }

  // 敌机 vs 玩家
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
        const killed = playerCtrl.takeDamage();
        if (killed) {
          this._triggerGameOver();
          return;
        }
        continue;
      }
    }
  }

  // Boss 机体 vs 玩家
  private _checkBossesVsPlayer(): void {
    if (!this.bossContainer || !this.playerNode) return;
    if (!this._activeBossNode || !this._activeBossNode.isValid) return;

    const bossCtrl = this._activeBossNode.getComponent(BossController);
    if (!bossCtrl) return;

    const playerCtrl = this.playerNode.getComponent(PlayerController);
    if (!playerCtrl) return;
    const playerBox = playerCtrl.getBoundingBox();

    if (this._aabbCollision(playerBox, bossCtrl.getBoundingBox())) {
      const killed = playerCtrl.takeDamage();
      if (killed) {
        this._triggerGameOver();
      }
    }
  }

  // ==================== 道具效果 ====================

  private _applyPowerUp(playerCtrl: PlayerController, type: PowerUpType): void {
    switch (type) {
      case PowerUpType.BLUE: {
        const applied = playerCtrl.applyBluePowerUp();
        if (applied) {
          console.log(`[道具] 蓝色——子弹排数提升 (${playerCtrl.bluePowerUpStacks}/${GAME_CONFIG.BLUE_POWERUP_MAX_STACKS})，当前排数：${playerCtrl.currentBulletRows}`);
        }
        break;
      }
      case PowerUpType.RED: {
        const applied = playerCtrl.applyRedPowerUp();
        if (applied) {
          const size = playerCtrl.currentBulletSize;
          console.log(`[道具] 红色——子弹增大+威力提升 (${playerCtrl.redPowerUpStacks}/${GAME_CONFIG.RED_POWERUP_MAX_STACKS})，威力：${playerCtrl.currentBulletPower}，尺寸：${size.width.toFixed(0)}x${size.height.toFixed(0)}`);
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
    // 切回普通 BGM 再停止 + 失败音效
    AudioManager.instance?.switchToNormalBGM();
    AudioManager.instance?.stopBGM();
    AudioManager.instance?.playSFX('lose', GAME_CONFIG.SFX_LOSE_VOLUME);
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

    // 重置蓝色道具掉落
    this._blueDropPhase = 0;
    this._blueDropTimer = 0;

    // 重置 Boss 状态
    this._bossSchedulingState = BossSchedulingState.IDLE;
    this._bossesSpawned = 0;
    this._bossesDefeated = 0;
    this._bossWarningTimer = 0;
    this._bossCooldownTimer = 0;
    this._activeBossNode = null;

    // 清理所有容器
    if (this.enemyContainer) this.enemyContainer.removeAllChildren();
    if (this.playerBulletContainer) this.playerBulletContainer.removeAllChildren();
    if (this.enemyBulletContainer) this.enemyBulletContainer.removeAllChildren();
    if (this.powerUpContainer) this.powerUpContainer.removeAllChildren();
    if (this.bossContainer) this.bossContainer.removeAllChildren();

    // 重置玩家
    if (this.playerNode) {
      this.playerNode.setPosition(0, GAME_CONFIG.PLAYER_INITIAL_Y, 0);
      const playerCtrl = this.playerNode.getComponent(PlayerController);
      if (playerCtrl) {
        playerCtrl.bluePowerUpStacks = 0;
        playerCtrl.redPowerUpStacks = 0;
        playerCtrl.hp = GAME_CONFIG.PLAYER_HP_INITIAL;
        playerCtrl.maxHp = GAME_CONFIG.PLAYER_HP_INITIAL;
      }
    }

    // 确保音频恢复
    AudioManager.instance?.resumeBGM();
  }
}
