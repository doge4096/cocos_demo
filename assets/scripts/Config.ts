// 配置常量
// 游戏中使用的全局配置

export const GAME_CONFIG = {
  // 画布尺寸
  DESIGN_WIDTH: 960,
  DESIGN_HEIGHT: 640,

  // ==================== 玩家配置 ====================
  PLAYER_SPEED: 300,                          // 玩家移动速度（像素/秒）
  PLAYER_SIZE: { width: 48, height: 48 },      // 玩家飞机尺寸
  PLAYER_COLOR: '#4488ff',                     // 玩家颜色（蓝色）
  PLAYER_INITIAL_Y: -250,                      // 玩家初始 Y 坐标
  PLAYER_HP_INITIAL: 3,                        // 玩家初始血量（爱心数）
  PLAYER_HP_PER_BOSS: 1,                       // 每击败一个 Boss 增加的血量上限
  PLAYER_INVINCIBLE_DURATION: 0.5,             // 受伤无敌时间（秒）

  // ==================== 玩家子弹配置 ====================
  BULLET_SPEED_BASE: 400,                      // 初始子弹速度
  BULLET_SPEED_MAX: 900,                       // 最大子弹速度
  BULLET_SPEED_INCREASE: 10,                   // 每秒增加的速度
  BULLET_SIZE: { width: 6, height: 16 },        // 子弹基础尺寸
  BULLET_COLOR: '#ffcc00',                     // 子弹颜色（金色）
  FIRE_INTERVAL_BASE: 0.2,                     // 基础射击间隔（秒）
  BULLET_POWER_BASE: 1,                        // 子弹初始威力
  BULLET_ROW_SPACING: 14,                      // 多排子弹排间距
  BULLET_ROW_MAX: 4,                           // 最大子弹排数（1+3）

  // ==================== 敌机配置 ====================
  ENEMY_SPEED_BASE: 120,                       // 初始敌机速度
  ENEMY_SPEED_MAX: 350,                        // 最大敌机速度
  ENEMY_SPEED_INCREASE: 7.7,                   // 每秒增加的速度（~30s 达到最大值）
  ENEMY_SIZE: { width: 40, height: 40 },        // 敌机尺寸（阶段1）
  ENEMY_COLOR: '#ff4444',                      // 敌机颜色（红色）
  ENEMY_SPAWN_Y: 350,                          // 敌机生成 Y 坐标（屏幕顶部外）
  ENEMY_SPAWN_X_RANGE: 420,                    // 敌机生成 X 范围 [-420, 420]

  // 敌机生成间隔（难度递增相关）
  ENEMY_SPAWN_INTERVAL_BASE: 2.0,              // 初始生成间隔（秒）
  ENEMY_SPAWN_INTERVAL_MIN: 0.25,              // 最小生成间隔（秒）
  ENEMY_SPAWN_INTERVAL_DECREASE: 0.04,         // 每秒减少的间隔

  // ==================== 敌机子弹配置 ====================
  ENEMY_BULLET_SPEED: 250,                     // 敌机子弹速度
  ENEMY_BULLET_COLOR: '#ff6644',               // 敌机子弹颜色（橙红）
  ENEMY_FIRE_INTERVAL_BASE: 2.0,               // 敌机基础射击间隔（秒）
  ENEMY_FIRE_INTERVAL_MIN: 0.5,                // 敌机最小射击间隔（秒）
  ENEMY_FIRE_INTERVAL_DECREASE: 0.03,          // 每秒减少的射击间隔

  // ==================== 阶段1 敌机配置（Boss1 死亡前）====================
  PHASE1_ENEMY_HP: 3,                          // 普通敌机血量
  PHASE1_ENEMY_SIZE: { width: 40, height: 40 },
  PHASE1_ENEMY_COLOR: '#ff4444',

  // ==================== 阶段2 敌机配置（Boss1 死亡后）====================
  PHASE2_ENEMY_HP: 8,                          // 缓慢敌机血量
  PHASE2_ENEMY_SPEED: 80,                      // 移动速度较慢
  PHASE2_ENEMY_SIZE: { width: 44, height: 44 },
  PHASE2_ENEMY_COLOR: '#ff8800',               // 橙色
  PHASE2_BULLET_SPEED: 150,                    // 子弹速度较慢
  PHASE2_BULLET_COUNT: 3,                      // 扇形子弹数量
  PHASE2_FAN_ANGLE: 40,                        // 扇形角度（度）
  PHASE2_FIRE_INTERVAL: 3.0,                   // 射击间隔

  // ==================== 阶段3 敌机配置（Boss2 死亡后）====================
  PHASE3_ENEMY_HP: 1,                          // 小型敌机血量
  PHASE3_ENEMY_SPEED: 180,                     // 水平移动速度
  PHASE3_ENEMY_SIZE: { width: 24, height: 24 },
  PHASE3_ENEMY_COLOR: '#cc44ff',               // 紫色
  PHASE3_ARC_AMPLITUDE: 60,                    // 弧线摆动幅度

  // ==================== Boss 通用配置 ====================
  BOSS_COUNT: 3,                               // Boss 总数
  BOSS_SPAWN_INTERVAL: 30,                     // Boss 生成间隔（秒）
  BOSS_WARNING_DURATION: 3,                    // 出现前警告时间（秒）
  BOSS_SIZE: { width: 120, height: 120 },      // Boss 体型（普通敌机 3 倍）
  BOSS_MOVE_TOP: 250,                          // Boss 移动上边界（上半区）
  BOSS_MOVE_BOTTOM: 40,                        // Boss 移动下边界
  BOSS_BULLET_SPEED: 220,                      // Boss 子弹速度
  BOSS_BULLET_COLOR: '#ff2222',                // Boss 子弹颜色
  BOSS_SCORE: 100,                             // 击败 Boss 分数
  BOSS_BOUNCE_BULLET_COLOR: '#ffaa44',         // Boss 反弹子弹颜色
  BOSS_COOLDOWN: 2,                            // Boss 击败后冷却时间（秒）

  // Boss 1 配置
  BOSS1_HP: 30,
  BOSS1_SPEED: 50,
  BOSS1_FIRE_INTERVAL: 1.5,                    // 射击间隔（秒）
  BOSS1_BULLET_ROWS: 3,                        // 平行排数
  BOSS1_BULLET_PER_ROW: 5,                     // 每排子弹数
  BOSS1_PARALLEL_SPACING: 30,                  // 排间距

  // Boss 2 配置
  BOSS2_HP: 75,                                 // 50 +50% = 75
  BOSS2_SPEED: 45,
  BOSS2_FIRE_INTERVAL: 1.8,                    // 射击间隔（秒）
  BOSS2_BULLET_COUNT: 7,                       // 扇形子弹数量
  BOSS2_FAN_ANGLE: 60,                         // 扇形角度（度）

  // Boss 3 配置
  BOSS3_HP: 160,                                // 80 +100% = 160
  BOSS3_SPEED: 55,
  BOSS3_FIRE_INTERVAL: 1.5,                    // 射击间隔（秒）
  BOSS3_PARALLEL_COUNT: 5,                     // 平行子弹数
  BOSS3_SCATTER_COUNT: 5,                      // 散射子弹数
  BOSS3_SCATTER_ANGLE: 50,                     // 散射角度（度）

  // ==================== 道具配置 ====================
  POWERUP_SIZE: { width: 24, height: 24 },      // 道具尺寸
  POWERUP_FALL_SPEED: 80,                       // 道具下落速度
  POWERUP_SPAWN_MIN: 8,                         // 道具最小生成间隔（秒）
  POWERUP_SPAWN_MAX: 18,                        // 道具最大生成间隔（秒）
  POWERUP_LIFETIME: 10,                         // 道具存在时间（秒）

  // 蓝色道具 —— 增加子弹排数（固定时间掉落）
  BLUE_POWERUP_COLOR: '#44aaff',               // 蓝色道具颜色
  BLUE_POWERUP_MAX_STACKS: 3,                   // 最多叠加 3 次（1+3=4排）
  BLUE_DROP1_TIME: 20,                          // 第一个蓝色道具掉落时间（秒）
  BLUE_DROP_DELAY_AFTER_BOSS: 20,               // Boss 死亡后延迟掉落蓝色道具（秒）

  // 红色道具 —— 增大子弹 + 增加威力
  RED_POWERUP_COLOR: '#ff5555',                // 红色道具颜色
  RED_POWERUP_MAX_STACKS: 2,                    // 最多叠加 2 次
  RED_POWERUP_SIZE_INCREASE: 0.8,               // 每次增加 80% 子弹尺寸
  RED_POWERUP_DAMAGE_INCREASE: 1,               // 每次增加 1 点威力

  // 爱心道具 —— 回复血量
  HEART_POWERUP_COLOR: '#ff4488',              // 爱心道具颜色（粉红）
  HEART_DROP_CHANCE: 0.01,                      // 击败敌机掉落概率（1%）
  BOSS_HEART_DROP_COUNT: 2,                     // Boss 死亡掉落爱心数量

  // ==================== 爆炸特效 ====================
  EXPLOSION_PARTICLE_COUNT_MIN: 12,             // 最少粒子数
  EXPLOSION_PARTICLE_COUNT_MAX: 20,             // 最多粒子数
  EXPLOSION_DURATION_MIN: 0.4,                  // 最短持续时间（秒）
  EXPLOSION_DURATION_MAX: 0.6,                  // 最长持续时间（秒）
  EXPLOSION_PARTICLE_SPEED_MIN: 120,            // 粒子最小速度
  EXPLOSION_PARTICLE_SPEED_MAX: 300,            // 粒子最大速度
  EXPLOSION_COLOR_START: '#ff8800',             // 粒子起始颜色（橙）
  EXPLOSION_COLOR_END: '#ffdd00',               // 粒子结束颜色（黄）

  // ==================== 音频配置 ====================
  BGM_PATH: 'sounds/bgm',                       // 背景音乐路径（assets/resources/sounds/bgm.mp3）
  BGM_VOLUME: 0.14,                              // 背景音乐音量（0~1）
  BOSS_BGM_PATH: 'sounds/boss_bgm',             // Boss 战背景音乐（assets/resources/sounds/boss_bgm.mp3）
  BOSS_BGM_VOLUME: 0.14,                         // Boss 战背景音乐音量（0~1）
  SFX_VOLUME: 0.5,                              // 音效默认音量（0~1）
  SFX_SHOOT_VOLUME: 0.05,                       // 射击音效音量
  SFX_EXPLOSION_VOLUME: 0.3,                    // 普通爆炸音效音量
  SFX_BOSS_EXPLOSION_VOLUME: 0.9,               // Boss 爆炸音效音量
  SFX_WIN_VOLUME: 0.7,                          // 胜利音效音量
  SFX_LOSE_VOLUME: 0.7,                         // 失败音效音量
  SFX_PLAYER_HURT_VOLUME: 0.6,                  // 玩家受伤音效音量
  SFX_POWERUP_VOLUME: 0.9,                       // 拾取道具音效音量
  SFX_HEAL_VOLUME: 0.9,                          // 回血音效音量

  // ==================== 敌机阶段生成配置 ====================
  // 阶段2（Boss1死亡后）：敌机生成间隔倍率（>1=降低频率）
  PHASE2_SPAWN_MULTIPLIER: 1.5,                 // 阶段2 生成间隔倍率
  // 阶段3（Boss2死亡后）：敌机生成间隔倍率
  PHASE3_SPAWN_MULTIPLIER: 2.0,                 // 阶段3 生成间隔倍率
};
