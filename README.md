# 充电柜监控系统

4 槽位充电柜的监控程序，通过串口与充电柜通信，采集每个槽位充电宝的电压、电流、温度、电量、健康度等数据，并支持下发充放电参数。提供网页版和桌面版两种形态，共用同一套后端代码。

## 功能

- 4 槽位充电宝状态总览（任务、电压、电流、温度、电量、健康度、循环次数）
- 充放电参数下发（仓位、放电电压、放电电流、是否循环、间隔时间）
- HDLC 协议查询面板（查看原始请求/响应帧、解析结果）
- 数据日志（按日期分文件 CSV，仅记录真实设备数据）
- 串口连接管理（COM 口扫描、波特率选择、连接状态同步）
- 未连接设备时显示离线数据，并在界面上明确标注

## 技术栈

**前端**：React 18 + TypeScript + Vite + Tailwind CSS + Zustand + React Router

**后端**：Python + Flask + Flask-CORS + pyserial

**桌面外壳**：pywebview（调用系统 Edge WebView2）

**打包**：PyInstaller（网页版用文件夹模式，桌面版用单文件模式）

## 目录结构

```
.
├── src/                      # React 前端源码
│   ├── components/           # 组件（卡片、详情抽屉、协议面板等）
│   ├── pages/                # 页面（Home）
│   ├── services/             # 数据服务（后端 API 封装）
│   ├── contexts/             # 串口状态全局 Context
│   ├── types/                # 类型定义
│   └── lib/                  # 工具函数
├── serial_bridge.py          # Flask 后端（API + 串口通信 + Mock 数据）
├── hdlc_protocol.py          # HDLC 协议解析与打包
├── desktop_app.py            # 桌面版入口（pywebview）
├── app.spec                  # 网页版 PyInstaller 配置
├── desktop.spec              # 桌面版 PyInstaller 配置
├── 启动.bat                  # 网页版打包后启动脚本
├── 启动Bridge服务.bat         # 开发时启动后端
├── 启动React前端.bat          # 开发时启动前端
├── build.bat                 # 网页版一键打包脚本
├── requirements.txt
└── package.json
```

## 开发模式运行

需要 Node.js 18+ 和 Python 3.10+。

**后端**：

```bash
pip install -r requirements.txt
python serial_bridge.py
```

后端启动后监听 `http://localhost:5000`。

**前端**：

```bash
npm install
npm run dev
```

前端默认运行在 `http://localhost:5173`。

也可以直接双击 `启动Bridge服务.bat` 和 `启动React前端.bat`。

## 工作模式

通过后端的 `USE_MOCK` 变量或 `/api/protocol/mode` 接口切换：

- **真实模式**：通过串口向充电柜下发 HDLC 指令并解析响应
- **离线模式**：不连接硬件，使用内置数据驱动界面

未连接设备但处于真实模式时，后端会自动降级返回离线数据并在响应中标记 `degraded=true`，前端顶部会显示黄色提示条。**离线数据不写入日志文件**，避免污染真实采集记录。

## 协议

上位机与充电柜之间使用 HDLC 帧格式通信：

- 帧定界符：`0x7E`
- 校验：CRC16-CCITT-FALSE
- 转义：帧内 `0x7E` / `0x7D` 按标准 HDLC 转义规则处理

主要命令字：

| 命令字 | 方向 | 说明 |
|--------|------|------|
| 0x01 | 上位机 → 柜 | 查询全部槽位状态 |
| 0x02 | 上位机 → 柜 | 查询单个槽位状态 |
| 0x04 | 上位机 → 柜 | 下发充放电任务参数 |

响应帧使用与请求相同的命令字。

单槽位数据 30 字节，包含任务状态（5 字节）和实时数据（25 字节）。详细字段定义见 `hdlc_protocol.py` 中的 `unpack_powerbank_status`。

## 打包

**网页版**（文件夹模式）：

```bash
npm run build
build.bat
```

产物位于 `dist/app/`，与 `启动.bat` 一起压缩分发即可。用户双击 `启动.bat` 启动，浏览器自动打开。

**桌面版**（单文件 exe）：

```bash
npm run build
pyinstaller --noconfirm --clean desktop.spec
```

产物为 `dist/充电柜监控.exe`，双击运行，无命令行窗口。

## 日志

真实模式下，每次成功查询的数据会追加到 `logs/cabinet_data_YYYY-MM-DD.csv`，字段包含时间、槽位、任务、电压、电流、电量、温度、健康度、充放电次数、循环次数。

打包后日志目录位于 exe 同级 `logs/` 文件夹下，串口发送的原始数据同时记录在 `sent_data.log` 中。

## 注意事项

- 同一 COM 口不允许两个进程同时打开，网页版与桌面版不可同时运行
- 真实模式下需先在协议调试面板连接正确的串口设备
- 设置指令响应超时 5 秒，不重传
