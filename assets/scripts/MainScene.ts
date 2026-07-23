// MainScene 主场景脚本
// 游戏入口，负责初始化游戏逻辑

import { _decorator, Component, Node } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('MainScene')
export class MainScene extends Component {
  start() {
    // 游戏启动逻辑
    console.log('Cocos Demo 游戏启动！');
  }

  update(deltaTime: number) {
    // 每帧更新逻辑
  }
}
