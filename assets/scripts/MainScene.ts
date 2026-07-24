// MainScene 主场景脚本
// 游戏入口，负责初始化场景节点、UI、暂停面板和音量控制
// 新增 Boss 容器、Boss 警告文字、爆炸特效容器

import { _decorator, Component, Node, Label, UITransform, Color, Graphics, input, Input, KeyCode, tween } from 'cc';
import { GAME_CONFIG } from './Config';
import { PlayerController } from './PlayerController';
import { GameManager } from './GameManager';
import { AudioManager } from './AudioManager';
const { ccclass } = _decorator;

@ccclass('MainScene')
export class MainScene extends Component {
  // 场景节点
  private _playerNode: Node | null = null;
  private _enemyContainer: Node | null = null;
  private _playerBulletContainer: Node | null = null;
  private _enemyBulletContainer: Node | null = null;
  private _powerUpContainer: Node | null = null;
  private _bossContainer: Node | null = null;
  private _gameManager: GameManager | null = null;
  private _playerCtrl: PlayerController | null = null;

  // UI —— 游戏 HUD
  private _scoreLabel: Label | null = null;
  private _timeLabel: Label | null = null;
  private _powerUpStatusLabel: Label | null = null;
  private _hpNode: Node | null = null;           // HP 爱心容器
  private _hpGraphics: Graphics | null = null;   // 爱心绘制
  private _gameOverNode: Node | null = null;
  private _gameOverLabel: Label | null = null;

  // UI —— Boss 警告
  private _bossWarningNode: Node | null = null;
  private _bossWarningLabel: Label | null = null;

  // UI —— 暂停面板
  private _pauseNode: Node | null = null;
  private _pauseVolumeLabel: Label | null = null;
  private _pauseVolumeBar: Graphics | null = null;
  private _pauseVolumeBarNode: Node | null = null;

  // 游戏结束标记
  private _gameEnded: boolean = false;

  start() {
    this._createGameObjects();
    this._createUI();
    this._createPausePanel();
    this._registerEvents();
    this._setupKeyboard();

    // 尝试播放背景音乐
    AudioManager.instance?.playBGM();

    console.log('飞机大战启动！方向键/WASD 移动，ESC 暂停');
    console.log('Boss 系统已就绪：每 30 秒出现一个 Boss，共 3 个');
  }

  update(_deltaTime: number) {
    if (this._gameEnded) return;

    // 更新分数
    if (this._scoreLabel && this._gameManager) {
      this._scoreLabel.string = `分数：${this._gameManager.score}`;
    }

    // 更新游戏时间
    if (this._timeLabel && this._gameManager) {
      const t = Math.floor(this._gameManager.elapsedTime);
      const min = Math.floor(t / 60);
      const sec = t % 60;
      this._timeLabel.string = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }

    // 更新 HP 爱心
    if (this._hpGraphics && this._playerCtrl) {
      this._drawHearts(this._playerCtrl.hp, this._playerCtrl.maxHp);
    }

    // 更新道具状态
    if (this._powerUpStatusLabel && this._playerCtrl) {
      const b = this._playerCtrl.bluePowerUpStacks;
      const bm = GAME_CONFIG.BLUE_POWERUP_MAX_STACKS;
      const r = this._playerCtrl.redPowerUpStacks;
      const rm = GAME_CONFIG.RED_POWERUP_MAX_STACKS;
      this._powerUpStatusLabel.string = `子弹排数 ${b}/${bm}  |  子弹威力 ${r}/${rm}`;
    }
  }

  // ==================== 场景创建 ====================

  private _createGameObjects(): void {
    const root = this.node;

    // --- 玩家 ---
    this._playerNode = new Node('Player');
    this._playerCtrl = this._playerNode.addComponent(PlayerController);
    this._playerCtrl.screenHalfWidth = GAME_CONFIG.DESIGN_WIDTH / 2;
    this._playerCtrl.screenHalfHeight = GAME_CONFIG.DESIGN_HEIGHT / 2;
    this._playerNode.setPosition(0, GAME_CONFIG.PLAYER_INITIAL_Y, 0);
    this._playerNode.setParent(root);

    // --- 容器节点 ---
    this._enemyContainer = new Node('EnemyContainer');
    this._enemyContainer.setParent(root);

    this._playerBulletContainer = new Node('PlayerBulletContainer');
    this._playerBulletContainer.setParent(root);

    this._enemyBulletContainer = new Node('EnemyBulletContainer');
    this._enemyBulletContainer.setParent(root);

    this._powerUpContainer = new Node('PowerUpContainer');
    this._powerUpContainer.setParent(root);

    // Boss 容器（与普通敌机分离）
    this._bossContainer = new Node('BossContainer');
    this._bossContainer.setParent(root);

    this._playerCtrl.bulletContainer = this._playerBulletContainer;

    // --- AudioManager ---
    const audioNode = new Node('AudioManager');
    audioNode.addComponent(AudioManager);
    audioNode.setParent(root);

    // --- GameManager ---
    const gmNode = new Node('GameManager');
    this._gameManager = gmNode.addComponent(GameManager);
    this._gameManager.playerNode = this._playerNode;
    this._gameManager.enemyContainer = this._enemyContainer;
    this._gameManager.playerBulletContainer = this._playerBulletContainer;
    this._gameManager.enemyBulletContainer = this._enemyBulletContainer;
    this._gameManager.powerUpContainer = this._powerUpContainer;
    this._gameManager.bossContainer = this._bossContainer;
    gmNode.setParent(root);
  }

  // ==================== HUD 创建 ====================

  private _createUI(): void {
    const root = this.node;

    // 分数（左上角）
    const scoreNode = new Node('ScoreLabel');
    const st = scoreNode.addComponent(UITransform);
    st.setContentSize(300, 40);
    this._scoreLabel = scoreNode.addComponent(Label);
    this._scoreLabel.string = '分数：0';
    this._scoreLabel.fontSize = 24;
    this._scoreLabel.color = Color.WHITE;
    scoreNode.setPosition(-GAME_CONFIG.DESIGN_WIDTH / 2 + 160, GAME_CONFIG.DESIGN_HEIGHT / 2 - 30, 0);
    scoreNode.setParent(root);

    // HP 爱心显示（分数下方）
    this._hpNode = new Node('HPDisplay');
    const hpt = this._hpNode.addComponent(UITransform);
    hpt.setContentSize(200, 30);
    this._hpGraphics = this._hpNode.addComponent(Graphics);
    this._hpNode.setPosition(-GAME_CONFIG.DESIGN_WIDTH / 2 + 100, GAME_CONFIG.DESIGN_HEIGHT / 2 - 65, 0);
    this._hpNode.setParent(root);

    // 游戏时间（顶部居中）
    const timeNode = new Node('TimeLabel');
    const tmt = timeNode.addComponent(UITransform);
    tmt.setContentSize(200, 40);
    this._timeLabel = timeNode.addComponent(Label);
    this._timeLabel.string = '00:00';
    this._timeLabel.fontSize = 24;
    this._timeLabel.color = Color.WHITE;
    timeNode.setPosition(0, GAME_CONFIG.DESIGN_HEIGHT / 2 - 30, 0);
    timeNode.setParent(root);

    // 道具状态（右上角）
    const statusNode = new Node('PowerUpStatus');
    const sst = statusNode.addComponent(UITransform);
    sst.setContentSize(400, 40);
    this._powerUpStatusLabel = statusNode.addComponent(Label);
    this._powerUpStatusLabel.string = '子弹排数 0/3  |  子弹威力 0/2';
    this._powerUpStatusLabel.fontSize = 20;
    this._powerUpStatusLabel.color = new Color(200, 200, 200, 255);
    statusNode.setPosition(GAME_CONFIG.DESIGN_WIDTH / 2 - 220, GAME_CONFIG.DESIGN_HEIGHT / 2 - 30, 0);
    statusNode.setParent(root);

    // Boss 警告文字（顶部居中，初始隐藏）
    this._bossWarningNode = new Node('BossWarning');
    const bwt = this._bossWarningNode.addComponent(UITransform);
    bwt.setContentSize(500, 60);
    this._bossWarningLabel = this._bossWarningNode.addComponent(Label);
    this._bossWarningLabel.string = '⚠ BOSS 来袭 ⚠';
    this._bossWarningLabel.fontSize = 42;
    this._bossWarningLabel.color = new Color(255, 50, 50, 255);
    this._bossWarningLabel.lineHeight = 50;
    this._bossWarningNode.setPosition(0, GAME_CONFIG.DESIGN_HEIGHT / 2 - 100, 0);
    this._bossWarningNode.setParent(root);
    this._bossWarningNode.active = false;

    // 游戏结束遮罩
    this._gameOverNode = new Node('GameOverPanel');
    const got = this._gameOverNode.addComponent(UITransform);
    got.setContentSize(GAME_CONFIG.DESIGN_WIDTH, GAME_CONFIG.DESIGN_HEIGHT);
    this._gameOverNode.setParent(root);

    const bg = this._gameOverNode.addComponent(Graphics);
    bg.fillColor = new Color(0, 0, 0, 180);
    bg.rect(-GAME_CONFIG.DESIGN_WIDTH / 2, -GAME_CONFIG.DESIGN_HEIGHT / 2,
      GAME_CONFIG.DESIGN_WIDTH, GAME_CONFIG.DESIGN_HEIGHT);
    bg.fill();

    const goText = new Node('GameOverText');
    const gott = goText.addComponent(UITransform);
    gott.setContentSize(400, 80);
    this._gameOverLabel = goText.addComponent(Label);
    this._gameOverLabel.string = '游戏结束';
    this._gameOverLabel.fontSize = 48;
    this._gameOverLabel.color = new Color(255, 80, 80, 255);
    this._gameOverLabel.lineHeight = 56;
    goText.setPosition(0, 40, 0);
    goText.setParent(this._gameOverNode);

    const restartText = new Node('RestartText');
    const rt = restartText.addComponent(UITransform);
    rt.setContentSize(400, 40);
    const restartLabel = restartText.addComponent(Label);
    restartLabel.string = '按空格键重新开始';
    restartLabel.fontSize = 22;
    restartLabel.color = new Color(200, 200, 200, 255);
    restartText.setPosition(0, -30, 0);
    restartText.setParent(this._gameOverNode);

    this._gameOverNode.active = false;
  }

  // ==================== 暂停面板 ====================

  private _createPausePanel(): void {
    const root = this.node;
    const HW = GAME_CONFIG.DESIGN_WIDTH / 2;
    const HH = GAME_CONFIG.DESIGN_HEIGHT / 2;

    this._pauseNode = new Node('PausePanel');
    const pt = this._pauseNode.addComponent(UITransform);
    pt.setContentSize(GAME_CONFIG.DESIGN_WIDTH, GAME_CONFIG.DESIGN_HEIGHT);
    this._pauseNode.setParent(root);

    // 半透明背景
    const pauseBg = this._pauseNode.addComponent(Graphics);
    pauseBg.fillColor = new Color(0, 0, 0, 170);
    pauseBg.rect(-HW, -HH, GAME_CONFIG.DESIGN_WIDTH, GAME_CONFIG.DESIGN_HEIGHT);
    pauseBg.fill();

    // "游戏暂停" 标题
    const titleNode = new Node('PauseTitle');
    const tt = titleNode.addComponent(UITransform);
    tt.setContentSize(300, 60);
    const titleLabel = titleNode.addComponent(Label);
    titleLabel.string = '游戏暂停';
    titleLabel.fontSize = 44;
    titleLabel.color = Color.WHITE;
    titleNode.setPosition(0, 80, 0);
    titleNode.setParent(this._pauseNode);

    // 音量文字标签
    const volLabelNode = new Node('VolumeLabel');
    const vt = volLabelNode.addComponent(UITransform);
    vt.setContentSize(200, 40);
    const volTextLabel = volLabelNode.addComponent(Label);
    volTextLabel.string = '音量';
    volTextLabel.fontSize = 22;
    volTextLabel.color = new Color(180, 180, 180, 255);
    volLabelNode.setPosition(0, 20, 0);
    volLabelNode.setParent(this._pauseNode);

    // 音量百分比
    const volPctNode = new Node('VolumePct');
    const vpt = volPctNode.addComponent(UITransform);
    vpt.setContentSize(200, 40);
    this._pauseVolumeLabel = volPctNode.addComponent(Label);
    this._refreshVolumeLabel();
    this._pauseVolumeLabel.fontSize = 36;
    this._pauseVolumeLabel.color = Color.WHITE;
    volPctNode.setPosition(0, -20, 0);
    volPctNode.setParent(this._pauseNode);

    // 音量条（用 Graphics 绘制）
    this._pauseVolumeBarNode = new Node('VolumeBar');
    const vbt = this._pauseVolumeBarNode.addComponent(UITransform);
    vbt.setContentSize(300, 24);
    this._pauseVolumeBar = this._pauseVolumeBarNode.addComponent(Graphics);
    this._drawVolumeBar();
    this._pauseVolumeBarNode.setPosition(0, -65, 0);
    this._pauseVolumeBarNode.setParent(this._pauseNode);

    // 操作提示
    const hintNode = new Node('PauseHint');
    const ht = hintNode.addComponent(UITransform);
    ht.setContentSize(400, 40);
    const hintLabel = hintNode.addComponent(Label);
    hintLabel.string = '← → 调节音量  |  ESC 继续游戏';
    hintLabel.fontSize = 20;
    hintLabel.color = new Color(150, 150, 150, 255);
    hintNode.setPosition(0, -110, 0);
    hintNode.setParent(this._pauseNode);

    // 初始隐藏
    this._pauseNode.active = false;
  }

  // 绘制/刷新音量条
  private _drawVolumeBar(): void {
    if (!this._pauseVolumeBar) return;

    const g = this._pauseVolumeBar;
    g.clear();

    const barW = 260;
    const barH = 16;
    const vol = AudioManager.instance?.volume ?? 0.7;

    // 背景条（深灰）
    g.fillColor = new Color(60, 60, 60, 255);
    g.rect(-barW / 2, -barH / 2, barW, barH);
    g.fill();

    // 已填充部分（白色）
    const fillW = barW * vol;
    g.fillColor = new Color(100, 200, 100, 255);
    g.rect(-barW / 2, -barH / 2, fillW, barH);
    g.fill();

    // 边框
    g.strokeColor = new Color(200, 200, 200, 255);
    g.lineWidth = 1;
    g.rect(-barW / 2, -barH / 2, barW, barH);
    g.stroke();
  }

  // 刷新音量百分比文字
  private _refreshVolumeLabel(): void {
    if (!this._pauseVolumeLabel) return;
    const vol = AudioManager.instance?.volume ?? 0.7;
    this._pauseVolumeLabel.string = `${Math.round(vol * 100)}%`;
  }

  // ==================== 事件 ====================

  private _registerEvents(): void {
    if (!this._gameManager) return;

    // 游戏结束
    this._gameManager.node.on('game-over', this._onGameOver, this);

    // 暂停切换
    this._gameManager.node.on('pause-toggled', this._onPauseToggled, this);

    // Boss 警告
    this._gameManager.node.on('boss-warning', this._onBossWarning, this);

    // 音量变化（由 AudioManager 发出）
    const audioNode = this.node.getChildByName('AudioManager');
    if (audioNode) {
      audioNode.on('volume-changed', this._onVolumeChanged, this);
    }
  }

  private _setupKeyboard(): void {
    input.on(Input.EventType.KEY_DOWN, (event) => {
      if (event.keyCode === KeyCode.SPACE && this._gameEnded) {
        this._restartGame();
      }
    }, this);
  }

  private _onGameOver(score: number): void {
    this._gameEnded = true;
    if (this._bossWarningNode) this._bossWarningNode.active = false;
    if (this._gameOverNode) this._gameOverNode.active = true;
    if (this._gameOverLabel) {
      this._gameOverLabel.string = `游戏结束\n最终分数：${score}`;
    }
  }

  // Boss 警告事件
  private _onBossWarning(show: boolean): void {
    if (!this._bossWarningNode || !this._bossWarningLabel) return;

    if (show) {
      this._bossWarningNode.active = true;
      // 闪烁动画：透明度在 1 和 0.3 之间循环
      tween(this._bossWarningLabel)
        .to(0.3, { color: new Color(255, 50, 50, 80) })
        .to(0.3, { color: new Color(255, 50, 50, 255) })
        .union()
        .repeat(4) // 3 秒内约 5 次闪烁
        .start();
    } else {
      // 停止闪烁，隐藏
      tween(this._bossWarningLabel).stop();
      this._bossWarningLabel.color = new Color(255, 50, 50, 255);
      this._bossWarningNode.active = false;
    }
  }

  private _onPauseToggled(paused: boolean): void {
    if (this._pauseNode) {
      this._pauseNode.active = paused;
    }
    if (paused) {
      this._refreshVolumeLabel();
      this._drawVolumeBar();
    }
  }

  private _onVolumeChanged(_vol: number): void {
    // 暂停面板打开时刷新显示
    if (this._pauseNode && this._pauseNode.active) {
      this._refreshVolumeLabel();
      this._drawVolumeBar();
    }
  }

  // 绘制爱心 HP
  private _drawHearts(hp: number, maxHp: number): void {
    if (!this._hpGraphics) return;
    this._hpGraphics.clear();

    const heartSize = 10;   // 爱心半径
    const spacing = 28;      // 爱心间距
    const startX = 0;
    const startY = 0;

    for (let i = 0; i < maxHp; i++) {
      const cx = startX + i * spacing;
      const isFilled = i < hp;

      if (isFilled) {
        // 填充爱心：粉红色
        this._drawOneHeart(cx, startY, heartSize, new Color(255, 60, 100, 255));
      } else {
        // 空心爱心：暗红色边框
        this._drawEmptyHeart(cx, startY, heartSize, new Color(120, 40, 60, 180));
      }
    }
  }

  // 绘制实心爱心
  private _drawOneHeart(cx: number, cy: number, s: number, color: Color): void {
    if (!this._hpGraphics) return;
    this._hpGraphics.fillColor = color;

    // 左圆
    this._hpGraphics.circle(cx - s * 0.35, cy + s * 0.1, s * 0.45);
    this._hpGraphics.fill();
    // 右圆
    this._hpGraphics.circle(cx + s * 0.35, cy + s * 0.1, s * 0.45);
    this._hpGraphics.fill();
    // 底部三角
    this._hpGraphics.moveTo(cx - s * 0.75, cy - s * 0.05);
    this._hpGraphics.lineTo(cx, cy - s * 0.85);
    this._hpGraphics.lineTo(cx + s * 0.75, cy - s * 0.05);
    this._hpGraphics.close();
    this._hpGraphics.fill();

    // 高光
    this._hpGraphics.fillColor = new Color(255, 255, 255, 120);
    this._hpGraphics.circle(cx - s * 0.2, cy + s * 0.35, s * 0.12);
    this._hpGraphics.fill();
  }

  // 绘制空心爱心
  private _drawEmptyHeart(cx: number, cy: number, s: number, color: Color): void {
    if (!this._hpGraphics) return;
    this._hpGraphics.strokeColor = color;
    this._hpGraphics.lineWidth = 2;

    // 左半弧
    this._hpGraphics.circle(cx - s * 0.35, cy + s * 0.1, s * 0.45);
    this._hpGraphics.stroke();
    // 右半弧
    this._hpGraphics.circle(cx + s * 0.35, cy + s * 0.1, s * 0.45);
    this._hpGraphics.stroke();
    // 底部三角轮廓
    this._hpGraphics.moveTo(cx - s * 0.75, cy - s * 0.05);
    this._hpGraphics.lineTo(cx, cy - s * 0.85);
    this._hpGraphics.lineTo(cx + s * 0.75, cy - s * 0.05);
    this._hpGraphics.stroke();
  }

  private _restartGame(): void {
    this._gameEnded = false;
    if (this._gameOverNode) this._gameOverNode.active = false;
    if (this._pauseNode) this._pauseNode.active = false;
    if (this._bossWarningNode) this._bossWarningNode.active = false;
    this._gameManager?.reset();
  }
}
