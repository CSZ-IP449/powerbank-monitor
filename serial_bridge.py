from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import serial
import serial.tools.list_ports
import threading
import time
import logging
import os
import csv
import random
import webbrowser
import sys

import hdlc_protocol as hdlc

app = Flask(__name__, static_folder=None)
CORS(app)

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

def _get_base_dir():
    """获取程序根目录，兼容开发模式和 PyInstaller 打包模式"""
    if getattr(sys, 'frozen', False):
        # PyInstaller 打包后，以 exe 所在目录为根
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))

# 日志目录在程序根目录下，方便用户查找
DATA_LOG_DIR = os.path.join(_get_base_dir(), 'logs')
LOG_FILE_NAME = 'sent_data.log'
LOG_FILE = os.path.join(_get_base_dir(), LOG_FILE_NAME)

# 前端静态文件目录（支持开发模式和 PyInstaller 打包模式）
def get_dist_dir():
    """获取前端 dist 目录路径，兼容 PyInstaller 打包后的路径"""
    if getattr(sys, 'frozen', False):
        # PyInstaller 打包后，dist 目录在 _internal 内
        base = getattr(sys, '_MEIPASS', os.path.dirname(sys.executable))
        dist_path = os.path.join(base, 'dist')
        if os.path.exists(dist_path):
            return dist_path
        # 有时候 _MEIPASS 指向 _internal，有时候不是
        dist_path = os.path.join(os.path.dirname(sys.executable), '_internal', 'dist')
        if os.path.exists(dist_path):
            return dist_path
        dist_path = os.path.join(os.path.dirname(sys.executable), 'dist')
        if os.path.exists(dist_path):
            return dist_path
        return dist_path  # 返回不存在的路径，后续会判断
    # 开发模式
    base = os.path.dirname(os.path.abspath(__file__))
    dist_path = os.path.join(base, 'dist')
    if os.path.exists(dist_path):
        return dist_path
    # 上一级目录查找
    alt = os.path.join(os.path.dirname(base), 'dist')
    if os.path.exists(alt):
        return alt
    return dist_path

DIST_DIR = get_dist_dir()
FRONTEND_SERVED = os.path.exists(DIST_DIR)

if FRONTEND_SERVED:
    logger.info(f"前端静态文件目录: {DIST_DIR}")
else:
    logger.warning(f"未找到 dist/ 目录（路径: {DIST_DIR}），仅提供 API 服务")

serial_connection = None
serial_lock = threading.Lock()
received_data_log = []
received_data_lock = threading.Lock()
read_thread = None
read_thread_running = False

# 运行模式：True = 离线模式（无硬件），False = 真实设备
USE_MOCK = False

# 离线模式数据（用于无硬件时的降级显示）
# voltage_para: 枚举值（1=5V, 2=9V, 3=12V）
# current_para: 枚举值（1~30，对应 100~3000mA）
mock_powerbanks = [
    {"slot": 1, "task": hdlc.TASK_CHARGE, "is_loop": 0, "voltage_para": 1, "current_para": 20,
     "discharge_count": 156, "charge_count": 342, "voltage": 3.85, "current": 1.50, "health": 96, "cyclecount": 128, "chip_temperature": 28, "soc": 65},
    {"slot": 2, "task": hdlc.TASK_IDLE, "is_loop": 0, "voltage_para": 1, "current_para": 20,
     "discharge_count": 207, "charge_count": 207, "voltage": 4.20, "current": 0.0, "health": 91, "cyclecount": 207, "chip_temperature": 25, "soc": 100},
    {"slot": 3, "task": hdlc.TASK_DISCHARGE, "is_loop": 0, "voltage_para": 1, "current_para": 27,
     "discharge_count": 89, "charge_count": 234, "voltage": 3.78, "current": -1.86, "health": 73, "cyclecount": 311, "chip_temperature": 41, "soc": 42},
    {"slot": 4, "task": hdlc.TASK_NONE, "is_loop": 0, "voltage_para": 0, "current_para": 0,
     "discharge_count": 0, "charge_count": 0, "voltage": 0.0, "current": 0.0, "health": 0, "cyclecount": 0, "chip_temperature": 0, "soc": 0},
]

def mock_tick():
    # 数据轻微波动
    for pb in mock_powerbanks:
        if pb["task"] == hdlc.TASK_NONE:
            continue

        if pb["task"] == hdlc.TASK_CHARGE:
            pb["voltage"] = min(4.2, pb["voltage"] + random.uniform(0, 0.02))
            pb["current"] = 1.5 + random.uniform(-0.2, 0.2)
            pb["chip_temperature"] = 27 + random.randint(-2, 4)
            pb["soc"] = min(100, pb["soc"] + random.randint(0, 2))
            if pb["voltage"] >= 4.15:
                pb["task"] = hdlc.TASK_IDLE
                pb["current"] = 0.0
                pb["charge_count"] += 1
                pb["soc"] = 100

        if pb["task"] == hdlc.TASK_DISCHARGE:
            pb["voltage"] = max(3.2, pb["voltage"] - random.uniform(0, 0.02))
            pb["current"] = -1.8 + random.uniform(-0.2, 0.2)
            pb["chip_temperature"] = 40 + random.randint(-3, 5)
            pb["soc"] = max(0, pb["soc"] - random.randint(0, 2))
            if pb["voltage"] <= 3.3:
                pb["task"] = hdlc.TASK_IDLE
                pb["current"] = 0.0
                pb["discharge_count"] += 1
                pb["soc"] = 0

        if pb["task"] == hdlc.TASK_IDLE and pb["voltage"] > 0:
            pb["chip_temperature"] = 25 + random.randint(-1, 2)

        if pb["health"] > 100:
            pb["health"] = 100

def mock_handle_request(frame_bytes):
    frame = hdlc.parse_frame(frame_bytes)
    cmd = frame["command"]

    if cmd == hdlc.CMD_QUERY_ALL:
        mock_tick()
        return hdlc.build_all_status_response(mock_powerbanks, frame["address"])

    if cmd == hdlc.CMD_QUERY_ONE:
        slot_id = frame["data"][0] if frame["data"] else 0
        if slot_id < 1 or slot_id > 4:
            return hdlc.build_error_response(hdlc.ERR_INVALID_SLOT, frame["address"])
        mock_tick()
        return hdlc.build_one_status_response(mock_powerbanks[slot_id - 1], frame["address"])

    if cmd == hdlc.CMD_SET_TASK:
        if len(frame["data"]) < 6:
            return hdlc.build_error_response(hdlc.ERR_INVALID_SLOT, frame["address"])
        slot = frame["data"][0]
        if slot < 1 or slot > 4:
            return hdlc.build_error_response(hdlc.ERR_INVALID_SLOT, frame["address"])
        # 直接返回成功
        return hdlc.build_set_task_response(0, frame["address"])

    return hdlc.build_error_response(hdlc.ERR_UNKNOWN_CMD, frame["address"])


# 存储各槽位最近一次下发的设置参数（供 UI 显示用）
set_task_config = {}  # {slot: {task, is_loop, voltage, current, interval}}


def send_hdlc_frame(request_frame: bytes, timeout: float = 2.0) -> bytes:
    """发送 HDLC 请求帧到真实设备并接收响应帧。

    Args:
        request_frame: 完整的 HDLC 帧字节
        timeout: 等待响应的超时时间（秒）

    Returns:
        响应帧字节

    Raises:
        Exception: 串口未连接、写入失败、或超时无响应
    """
    global serial_connection

    with serial_lock:
        if not serial_connection or not serial_connection.is_open:
            raise Exception('串口未连接，请先在协议调试面板连接设备')

        try:
            # 清空接收缓冲区
            try:
                if serial_connection.in_waiting:
                    serial_connection.reset_input_buffer()
            except Exception:
                pass

            # 发送帧
            serial_connection.write(request_frame)
            serial_connection.flush()

            logger.info(f"[HDLC-TX] {request_frame.hex(' ')}")

            # 等待响应
            raw_buffer = bytearray()
            start_time = time.time()
            while time.time() - start_time < timeout:
                if serial_connection.in_waiting > 0:
                    chunk = serial_connection.read(serial_connection.in_waiting)
                    raw_buffer.extend(chunk)

                    # 尝试从缓冲区中找完整帧
                    frames = hdlc.find_frames_in_buffer(bytes(raw_buffer))
                    if frames:
                        response = frames[-1]  # 取最后一帧
                        logger.info(f"[HDLC-RX] {response.hex(' ')}")
                        return response

                    # 如果缓冲区已足够大但没找到帧，可能需要等待更多数据
                    if len(raw_buffer) > 100:  # 防止无限积累
                        break

                time.sleep(0.02)

            raise Exception(f'等待响应超时（{timeout}秒）')

        except serial.SerialException as e:
            raise Exception(f'串口通信错误: {str(e)}')


def log_powerbank_data(parsed, source='real'):
    """把每次查询解析到的槽位数据追加写入 CSV 日志（按日期分文件）

    用 utf-8-sig 编码带 BOM，Excel 直接双击打开不会乱码。
    空仓槽位也记录，便于回溯槽位何时变空。

    Args:
        parsed: HDLC 解析后的数据
        source: 数据来源
            - 'real'   真实设备采集的数据（记录）
            - 'mock'   离线模式产生的数据（不记录）
            - 'degraded' 降级离线数据（不记录）
    """
    # 降级数据不记录到日志，避免污染真实数据
    if source in ('mock', 'degraded'):
        return

    if parsed.get('type') == 'all_status':
        powerbanks = parsed.get('powerbanks', [])
    elif parsed.get('type') == 'one_status':
        pb = parsed.get('powerbank')
        powerbanks = [pb] if pb else []
    else:
        return

    if not powerbanks:
        return

    if not os.path.exists(DATA_LOG_DIR):
        os.makedirs(DATA_LOG_DIR)

    log_path = os.path.join(DATA_LOG_DIR, f'cabinet_data_{time.strftime("%Y-%m-%d")}.csv')
    file_exists = os.path.exists(log_path)
    timestamp = time.strftime('%Y-%m-%d %H:%M:%S')

    try:
        with open(log_path, 'a', newline='', encoding='utf-8-sig') as f:
            writer = csv.writer(f)
            if not file_exists:
                writer.writerow([
                    '时间', '槽位', '任务', '电压(V)', '电流(A)', '电量(%)',
                    '温度(℃)', '健康度', '充电次数', '放电次数', '循环次数'
                ])
            for pb in powerbanks:
                writer.writerow([
                    timestamp,
                    pb['slot'],
                    pb['task_name'],
                    f"{pb['voltage']:.2f}",
                    f"{pb['current']:.2f}",
                    pb['soc'],
                    pb['chip_temperature'],
                    pb['health'],
                    pb['charge_count'],
                    pb['discharge_count'],
                    pb['cyclecount'],
                ])
    except OSError as e:
        logger.warning(f"数据日志写入失败: {e}")


def read_from_serial():
    """Background thread to read incoming serial data"""
    global serial_connection, read_thread_running
    while read_thread_running:
        with serial_lock:
            if not serial_connection or not serial_connection.is_open:
                time.sleep(0.1)
                continue
            
            if serial_connection.in_waiting > 0:
                try:
                    data = serial_connection.read(serial_connection.in_waiting)
                    timestamp = time.strftime('%H:%M:%S')
                    
                    # Decode or format
                    try:
                        ascii_data = data.decode('utf-8')
                        display_data = f"[{timestamp}] HEX: {data.hex(' ')} | ASCII: {repr(ascii_data)}"
                    except UnicodeDecodeError:
                        display_data = f"[{timestamp}] HEX: {data.hex(' ')} | (Not valid ASCII)"
                    
                    logger.info(f"[RX] {display_data}")
                    
                    with received_data_lock:
                        received_data_log.append({
                            'timestamp': timestamp,
                            'data': display_data,
                            'hex': data.hex(' '),
                            'ascii': repr(ascii_data) if 'ascii_data' in locals() else display_data
                        })
                        
                except Exception as e:
                    logger.error(f"Error reading serial: {e}")
        
        time.sleep(0.05) # Poll interval

@app.route('/api/ports', methods=['GET'])
def get_available_ports():
    """Get all available COM ports"""
    ports = serial.tools.list_ports.comports()
    port_list = []
    for p in ports:
        port_list.append({
            'port': p.device,
            'description': p.description,
            'hwid': p.hwid
        })
    return jsonify({'status': 'success', 'data': port_list})

@app.route('/api/connect', methods=['POST'])
def connect_serial():
    """Connect to a specific serial port"""
    global serial_connection
    data = request.json
    port_name = data.get('port')
    baudrate = data.get('baudrate', 115200)
    
    if not port_name:
        return jsonify({'status': 'error', 'message': 'Port name is required'}), 400
    
    with serial_lock:
        if serial_connection and serial_connection.is_open:
            serial_connection.close()
            
        try:
            # 显式禁用流控，设置写入超时，避免 write() 阻塞
            serial_connection = serial.Serial(
                port=port_name,
                baudrate=baudrate,
                bytesize=serial.EIGHTBITS,
                parity=serial.PARITY_NONE,
                stopbits=serial.STOPBITS_ONE,
                timeout=0.1,
                write_timeout=0.5,
                xonxoff=False,
                rtscts=False,
                dsrdtr=False,
            )
            time.sleep(0.5)
            
            # Start reading thread
            global read_thread, read_thread_running
            if read_thread_running:
                read_thread_running = False
                if read_thread:
                    read_thread.join(timeout=0.5)
            
            read_thread_running = True
            read_thread = threading.Thread(target=read_from_serial, daemon=True)
            read_thread.start()
            
            # Clear previous received data
            with received_data_lock:
                received_data_log.clear()
                
            return jsonify({
                'status': 'success', 
                'message': f'Connected to {port_name} at {baudrate} baud'
            })
        except serial.SerialException as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/disconnect', methods=['POST'])
def disconnect_serial():
    """Disconnect from current serial port"""
    global serial_connection, read_thread_running
    with serial_lock:
        read_thread_running = False
        if read_thread and read_thread.is_alive():
            read_thread.join(timeout=0.5)
            
        if serial_connection and serial_connection.is_open:
            serial_connection.close()
            return jsonify({'status': 'success', 'message': 'Disconnected'})
        return jsonify({'status': 'warning', 'message': 'No active connection'})

@app.route('/api/send', methods=['POST'])
def send_data():
    """Send data through serial port"""
    global serial_connection
    data = request.json
    message = data.get('message', '')
    encoding = data.get('encoding', 'utf-8')
    read_after = data.get('read_after', False)
    
    with serial_lock:
        if not serial_connection or not serial_connection.is_open:
            return jsonify({'status': 'error', 'message': 'No active serial connection'}), 400
        
        try:
            if encoding == 'hex':
                clean_hex = message.replace(' ', '').replace('\n', '')
                byte_data = bytes.fromhex(clean_hex)
            else:
                byte_data = message.encode(encoding)
            
            # 尝试写入前清理缓冲区，防止驱动卡死
            try:
                if serial_connection.in_waiting:
                    serial_connection.reset_input_buffer()
            except Exception:
                pass

            # 捕获可能的写入超时，尝试 reset 后重试
            try:
                serial_connection.write(byte_data)
            except serial.SerialTimeoutException:
                logger.warning("Write timeout caught, trying to reset and write again...")
                serial_connection.reset_output_buffer()
                try:
                    serial_connection.write(byte_data)
                except Exception as e:
                    raise Exception(f"写入失败: {str(e)}")
                    
            serial_connection.flush()
            
            # Log the sent data
            log_message = f"[TX] HEX: {byte_data.hex(' ')} | ASCII: {message}"
            logger.info(log_message)
            
            # Append to log file
            try:
                with open(LOG_FILE, 'a', encoding='utf-8') as f:
                    f.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} - {log_message}\n")
            except Exception as log_e:
                logger.error(f"Failed to write log file: {log_e}")
            
            response_data = ''
            if read_after:
                time.sleep(0.1)
                if serial_connection.in_waiting:
                    response_bytes = serial_connection.read(serial_connection.in_waiting)
                    timestamp = time.strftime('%H:%M:%S')
                    try:
                        response_data = response_bytes.decode('utf-8')
                    except UnicodeDecodeError:
                        response_data = response_bytes.hex(' ')
                    
                    # Also store in background log so UI can see it
                    display_data = f"[{timestamp}] HEX: {response_bytes.hex(' ')} | ASCII: {repr(response_data)}"
                    with received_data_lock:
                        received_data_log.append({
                            'timestamp': timestamp,
                            'data': display_data,
                            'hex': response_bytes.hex(' '),
                            'ascii': repr(response_data)
                        })
            
            return jsonify({
                'status': 'success',
                'sent': message,
                'bytes_sent': len(byte_data),
                'response': response_data,
                'has_response': bool(response_data)
            })
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/status', methods=['GET'])
def get_status():
    """Get current serial connection status"""
    global serial_connection
    with serial_lock:
        is_connected = serial_connection and serial_connection.is_open
        return jsonify({
            'status': 'success',
            'connected': is_connected,
            'port': serial_connection.port if is_connected else None,
            'baudrate': serial_connection.baudrate if is_connected else None
        })

@app.route('/api/logs', methods=['GET'])
def get_logs():
    """Get the content of sent_data.log"""
    try:
        if not os.path.exists(LOG_FILE):
            return jsonify({'status': 'success', 'logs': '', 'message': 'No log file found'})
        
        with open(LOG_FILE, 'r', encoding='utf-8') as f:
            content = f.read()
        return jsonify({'status': 'success', 'logs': content})
    except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/received', methods=['GET'])
def get_received_data():
    """Get all received data from serial port"""
    with received_data_lock:
        return jsonify({
            'status': 'success',
            'data': received_data_log.copy()
        })

@app.route('/api/clear_received', methods=['POST'])
def clear_received_data():
    """Clear the received data buffer"""
    with received_data_lock:
        received_data_log.clear()
    return jsonify({'status': 'success', 'message': 'Cleared'})

@app.route('/api/protocol/query', methods=['POST'])
def protocol_query():
    """通过 HDLC 协议查询充电柜数据"""
    data = request.json or {}
    query_type = data.get('type', 'all')
    slot_id = data.get('slot_id', 1)
    address = data.get('address', hdlc.ADDR_DEFAULT_CABINET)

    try:
        if query_type == 'all':
            request_frame = hdlc.build_query_all_request(address)
        else:
            request_frame = hdlc.build_query_one_request(slot_id, address)

        if USE_MOCK:
            # 离线模式：不经过串口，直接在软件内部响应
            response_frame = mock_handle_request(request_frame)
            mode = 'mock'
        else:
            # 真实设备模式：通过串口发送并接收响应
            response_frame = send_hdlc_frame(request_frame)
            mode = 'real'

        parsed = hdlc.parse_response(response_frame)

        # 仅真实设备数据记录到日志
        log_powerbank_data(parsed, source=mode)

        result = {
            'status': 'success',
            'mode': mode,
            'request_frame': request_frame.hex(' '),
            'response_frame': response_frame.hex(' '),
            'parsed': parsed,
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
        }

        logger.info(f"[HDLC] 查询[{mode}] 类型={query_type} 请求={request_frame.hex(' ')} 响应={response_frame.hex(' ')}")
        return jsonify(result)

    except Exception as e:
        logger.warning(f"[HDLC] 查询失败: {e}，降级到离线数据")
        # 真实模式下如果串口不可用，自动降级到离线数据
        if not USE_MOCK and ('串口未连接' in str(e) or 'timeout' in str(e).lower() or '超时' in str(e)):
            if query_type == 'all':
                request_frame = hdlc.build_query_all_request(address)
            else:
                request_frame = hdlc.build_query_one_request(slot_id, address)
            response_frame = mock_handle_request(request_frame)
            parsed = hdlc.parse_response(response_frame)
            # 降级数据不记录到日志
            log_powerbank_data(parsed, source='degraded')
            result = {
                'status': 'success',
                'mode': 'mock',
                'degraded': True,
                'degraded_reason': str(e),
                'request_frame': request_frame.hex(' '),
                'response_frame': response_frame.hex(' '),
                'parsed': parsed,
                'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            }
            return jsonify(result)
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/protocol/set-task', methods=['POST'])
def protocol_set_task():
    """下发充放电任务设置指令"""
    data = request.json or {}
    slot = data.get('slot', 1)
    task = data.get('task', 1)
    is_loop = data.get('is_loop', 0)
    voltage_para = data.get('voltage_para', 1)
    current_para = data.get('current_para', 10)
    interval = data.get('interval', 5)
    address = data.get('address', hdlc.ADDR_DEFAULT_CABINET)

    # 参数校验
    if slot < 1 or slot > 4:
        return jsonify({'status': 'error', 'message': '仓位号必须在 1-4 之间'}), 400
    if task not in (1, 2):
        return jsonify({'status': 'error', 'message': '任务必须是放电(1)或充电(2)'}), 400
    if voltage_para not in hdlc.VOLTAGE_ENUM:
        return jsonify({'status': 'error', 'message': '电压参数无效'}), 400
    if current_para not in hdlc.CURRENT_ENUM:
        return jsonify({'status': 'error', 'message': '电流参数无效'}), 400
    if interval not in hdlc.INTERVAL_ENUM:
        return jsonify({'status': 'error', 'message': '间隔时间无效'}), 400

    try:
        request_frame = hdlc.build_set_task_request(
            slot, task, is_loop, voltage_para, current_para, interval, address
        )

        if USE_MOCK:
            # 离线模式
            response_frame = mock_handle_request(request_frame)
            mode = 'mock'
        else:
            # 真实设备模式：设置指令超时 5 秒，不重传
            response_frame = send_hdlc_frame(request_frame, timeout=5.0)
            mode = 'real'

        parsed = hdlc.parse_response(response_frame)

        # 检查响应状态
        if parsed.get('type') == 'set_task' and parsed.get('status') != 0:
            error_msg = f"设备返回错误状态: {parsed.get('status')}"
            logger.warning(f"[HDLC] 设置任务 槽位={slot} 失败: {error_msg}")
            return jsonify({
                'status': 'error',
                'message': error_msg,
                'mode': mode,
                'request_frame': request_frame.hex(' '),
                'response_frame': response_frame.hex(' '),
                'parsed': parsed,
            }), 400

        # 存储设置参数供 UI 显示
        set_task_config[slot] = {
            'task': task,
            'task_name': hdlc.TASK_NAMES.get(task, '未知'),
            'is_loop': bool(is_loop),
            'voltage': hdlc.VOLTAGE_ENUM[voltage_para],
            'current': hdlc.CURRENT_ENUM[current_para],
            'interval': hdlc.INTERVAL_ENUM[interval],
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
        }

        result = {
            'status': 'success',
            'mode': mode,
            'request_frame': request_frame.hex(' '),
            'response_frame': response_frame.hex(' '),
            'parsed': parsed,
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'config': set_task_config[slot],
        }

        logger.info(f"[HDLC] 设置任务[{mode}] 槽位={slot} 请求={request_frame.hex(' ')}")
        return jsonify(result)

    except Exception as e:
        logger.warning(f"[HDLC] 设置任务失败: {e}")
        # 真实模式下如果串口不可用，自动降级到离线数据
        if not USE_MOCK and ('串口未连接' in str(e) or 'timeout' in str(e).lower() or '超时' in str(e)):
            response_frame = mock_handle_request(request_frame)
            parsed = hdlc.parse_response(response_frame)
            set_task_config[slot] = {
                'task': task,
                'task_name': hdlc.TASK_NAMES.get(task, '未知'),
                'is_loop': bool(is_loop),
                'voltage': hdlc.VOLTAGE_ENUM[voltage_para],
                'current': hdlc.CURRENT_ENUM[current_para],
                'interval': hdlc.INTERVAL_ENUM[interval],
                'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            }
            result = {
                'status': 'success',
                'mode': 'mock',
                'degraded': True,
                'degraded_reason': str(e),
                'request_frame': request_frame.hex(' '),
                'response_frame': response_frame.hex(' '),
                'parsed': parsed,
                'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
                'config': set_task_config[slot],
            }
            return jsonify(result)
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/protocol/set-task-config', methods=['GET'])
def get_set_task_config():
    """返回所有槽位最近一次下发的设置参数"""
    return jsonify({
        'status': 'success',
        'configs': set_task_config,
    })


@app.route('/api/protocol/mode', methods=['GET'])
def get_protocol_mode():
    """返回当前协议运行模式"""
    global USE_MOCK
    return jsonify({
        'status': 'success',
        'mode': 'mock' if USE_MOCK else 'real',
        'use_mock': USE_MOCK,
    })


@app.route('/api/protocol/mode', methods=['POST'])
def set_protocol_mode():
    """切换协议运行模式"""
    global USE_MOCK
    data = request.json or {}
    use_mock = data.get('use_mock', False)
    USE_MOCK = bool(use_mock)
    mode_name = 'mock' if USE_MOCK else 'real'
    logger.info(f"运行模式已切换为: {mode_name}")
    return jsonify({
        'status': 'success',
        'mode': mode_name,
        'use_mock': USE_MOCK,
    })


@app.route('/api/protocol/data-logs', methods=['GET'])
def get_data_logs():
    """返回数据日志，可指定日期，默认返回最新日期的记录"""
    all_dates = []
    if os.path.exists(DATA_LOG_DIR):
        for fname in os.listdir(DATA_LOG_DIR):
            if fname.startswith('cabinet_data_') and fname.endswith('.csv'):
                all_dates.append(fname[len('cabinet_data_'):-len('.csv')])
    all_dates.sort(reverse=True)

    date = request.args.get('date')
    if not date:
        if not all_dates:
            return jsonify({'status': 'success', 'dates': [], 'date': None, 'records': []})
        date = all_dates[0]

    log_path = os.path.join(DATA_LOG_DIR, f'cabinet_data_{date}.csv')
    if not os.path.exists(log_path):
        return jsonify({'status': 'error', 'message': f'日志文件不存在: {date}'}), 404

    records = []
    with open(log_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                records.append({
                    'time': row['时间'],
                    'slot': int(row['槽位']),
                    'task': row['任务'],
                    'voltage': float(row['电压(V)']),
                    'current': float(row['电流(A)']),
                    'soc': int(row['电量(%)']),
                    'temperature': int(row['温度(℃)']),
                    'health': int(row['健康度']),
                    'charge_count': int(row['充电次数']),
                    'discharge_count': int(row['放电次数']),
                    'cyclecount': int(row['循环次数']),
                })
            except (ValueError, KeyError):
                continue

    return jsonify({
        'status': 'success',
        'dates': all_dates,
        'date': date,
        'records': records,
    })


# ========== 前端静态文件托管 ==========

@app.route('/')
def serve_index():
    """返回前端首页"""
    if FRONTEND_SERVED:
        return send_from_directory(DIST_DIR, 'index.html')
    return "充电柜监控系统 - 前端未构建，请运行 npm run build", 404

@app.route('/<path:path>')
def serve_static(path):
    """托管前端静态资源"""
    if not FRONTEND_SERVED:
        return "前端未构建", 404

    # 优先匹配实际文件
    file_path = os.path.join(DIST_DIR, path)
    if os.path.isfile(file_path):
        return send_from_directory(DIST_DIR, path)

    # 否则返回 index.html（React Router 的 SPA 模式）
    return send_from_directory(DIST_DIR, 'index.html')


@app.errorhandler(500)
def handle_500(e):
    return jsonify({'status': 'error', 'message': f'服务器内部错误: {str(e)}'}), 500


@app.errorhandler(404)
def handle_404(e):
    # API 路径返回 JSON，其他路径返回 index.html（SPA 模式）
    if request.path.startswith('/api/'):
        return jsonify({'status': 'error', 'message': '接口不存在'}), 404
    if FRONTEND_SERVED:
        return send_from_directory(DIST_DIR, 'index.html')
    return jsonify({'status': 'error', 'message': '资源不存在'}), 404


if __name__ == '__main__':
    PORT = 5000
    print("=" * 50)
    print("  充电柜监控系统")
    print("=" * 50)
    print(f"")
    print(f"  服务启动中...")
    print(f"")
    print(f"  访问地址: http://localhost:{PORT}")
    print(f"")
    print(f"  提示: 连接充电柜后自动切换为实时数据；未连接时显示离线数据")
    print(f"")
    print("=" * 50)

    # 延迟 1.5 秒后自动打开浏览器（等待 Flask 启动）
    threading.Timer(1.5, lambda: webbrowser.open(f'http://localhost:{PORT}')).start()

    # 生产模式运行（debug=False）
    app.run(host='0.0.0.0', port=PORT, debug=False)
