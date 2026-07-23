// MainScene 主场景脚本
// 游戏入口，负责初始化场景节点、UI、暂停面板和音量控制

import { _decorator, Component, Node, Label, UITransform, Color, Graphics, input, Input, KeyCode } from 'cc';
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
  private _gameManager: GameManager | null = null;
  private _playerCtrl: PlayerController | null = null;

  // UI —— 游戏 HUD
  private _scoreLabel: Label | null = null;
  private _powerUpStatusLabel: Label | null = null;
  private _gameOverNode: Node | null = null;
  private _gameOverLabel: Label | null = null;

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
  }

  update(_deltaTime: number) {
    if (this._gameEnded) return;

    // 更新分数
    if (this._scoreLabel && this._gameManager) {
      this._scoreLabel.string = `分数：${this._gameManager.score}`;
    }

    // 更新道具状态
    if (this._powerUpStatusLabel && this._playerCtrl) {
      const b = this._playerCtrl.bluePowerUpStacks;
      const bm = GAME_CONFIG.BLUE_POWERUP_MAX_STACKS;
      const r = this._playerCtrl.redPowerUpStacks;
      const rm = GAME_CONFIG.RED_POWERUP_MAX_STACKS;
      this._powerUpStatusLabel.string = `射速 ${b}/${bm}  |  子弹大小 ${r}/${rm}`;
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

    this._playerCtrl.bulletContainer = this._playerBulletContainer;

    // --- AudioManager（挂载在同一节点或独立节点） ---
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

    // 道具状态（右上角）
    const statusNode = new Node('PowerUpStatus');
    const sst = statusNode.addComponent(UITransform);
    sst.setContentSize(400, 40);
    this._powerUpStatusLabel = statusNode.addComponent(Label);
    this._powerUpStatusLabel.string = '射速 0/3  |  子弹大小 0/2';
    this._powerUpStatusLabel.fontSize = 20;
    this._powerUpStatusLabel.color = new Color(200, 200, 200, 255);
    statusNode.setPosition(GAME_CONFIG.DESIGN_WIDTH / 2 - 220, GAME_CONFIG.DESIGN_HEIGHT / 2 - 30, 0);
    statusNode.setParent(root);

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
    if (this._gameOverNode) this._gameOverNode.active = true;
    if (this._gameOverLabel) {
      this._gameOverLabel.string = `游戏结束\n最终分数：${score}`;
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

  private _restartGame(): void {
    this._gameEnded = false;
    if (this._gameOverNode) this._gameOverNode.active = false;
    if (this._pauseNode) this._pauseNode.active = false;
    this._gameManager?.reset();
  }
}
