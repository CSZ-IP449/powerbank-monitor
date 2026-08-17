import struct

FRAME_FLAG = 0x7E
ESCAPE_CHAR = 0x7D
ESCAPE_XOR = 0x20

ADDR_BROADCAST = 0x00
ADDR_DEFAULT_CABINET = 0x01
CONTROL_FIELD = 0x03

CMD_QUERY_ALL = 0x01
CMD_QUERY_ONE = 0x02
CMD_QUERY_INFO = 0x03
CMD_SET_TASK = 0x04

RESP_ALL_STATUS = 0x81
RESP_ONE_STATUS = 0x82
RESP_INFO = 0x83
RESP_SET_TASK = 0x84
RESP_ERROR = 0xC0

# 电压枚举：枚举值 -> 物理值(V)
VOLTAGE_ENUM = {1: 5, 2: 9, 3: 12}
VOLTAGE_REVERSE = {v: k for k, v in VOLTAGE_ENUM.items()}

# 电流枚举：枚举值 -> 物理值(mA)
CURRENT_ENUM = {i: i * 100 for i in range(1, 31)}
CURRENT_REVERSE = {v: k for k, v in CURRENT_ENUM.items()}

# 间隔时间枚举：枚举值 -> 物理值(min)，0 表示无间隔时间
INTERVAL_ENUM = {i: i for i in range(0, 21)}
INTERVAL_REVERSE = {v: k for k, v in INTERVAL_ENUM.items()}

ERR_UNKNOWN_CMD = 0x01
ERR_INVALID_SLOT = 0x02
ERR_EMPTY_SLOT = 0x03
ERR_CRC_FAIL = 0x04
ERR_INTERNAL = 0xFF

TASK_IDLE = 0x00
TASK_DISCHARGE = 0x01
TASK_CHARGE = 0x02
TASK_NONE = 0x03

TASK_NAMES = {
    TASK_IDLE: "空闲",
    TASK_DISCHARGE: "放电",
    TASK_CHARGE: "充电",
    TASK_NONE: "无充电宝",
}

SLOT_SIZE = 30  # 任务状态5字节 + 实时数据25字节(含soc)


def crc16_ccitt(data: bytes) -> int:
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = (crc << 1) ^ 0x1021
            else:
                crc <<= 1
            crc &= 0xFFFF
    return crc


def escape_bytes(data: bytes) -> bytes:
    result = bytearray()
    for byte in data:
        if byte == FRAME_FLAG:
            result.append(ESCAPE_CHAR)
            result.append(FRAME_FLAG ^ ESCAPE_XOR)
        elif byte == ESCAPE_CHAR:
            result.append(ESCAPE_CHAR)
            result.append(ESCAPE_CHAR ^ ESCAPE_XOR)
        else:
            result.append(byte)
    return bytes(result)


def unescape_bytes(data: bytes) -> bytes:
    result = bytearray()
    i = 0
    while i < len(data):
        if data[i] == ESCAPE_CHAR:
            if i + 1 >= len(data):
                raise ValueError("转义序列不完整")
            result.append(data[i + 1] ^ ESCAPE_XOR)
            i += 2
        else:
            result.append(data[i])
            i += 1
    return bytes(result)


def build_frame(address: int, command: int, data: bytes = b"") -> bytes:
    payload = struct.pack("BBB", address, CONTROL_FIELD, command) + data
    crc = crc16_ccitt(payload)
    payload += struct.pack("<H", crc)
    escaped = escape_bytes(payload)
    return bytes([FRAME_FLAG]) + escaped + bytes([FRAME_FLAG])


def parse_frame(raw: bytes) -> dict:
    if len(raw) < 6:
        raise ValueError(f"帧长度不足: {len(raw)} 字节")

    if raw[0] != FRAME_FLAG or raw[-1] != FRAME_FLAG:
        raise ValueError("帧头或帧尾错误")

    inner = unescape_bytes(raw[1:-1])
    if len(inner) < 5:
        raise ValueError(f"去转义后数据长度不足: {len(inner)} 字节")

    payload = inner[:-2]
    crc_received = struct.unpack("<H", inner[-2:])[0]
    crc_calculated = crc16_ccitt(payload)

    crc_warning = crc_received != crc_calculated

    address = payload[0]
    control = payload[1]
    command = payload[2]
    data = payload[3:]

    return {
        "address": address,
        "control": control,
        "command": command,
        "data": data,
        "crc": crc_received,
        "crc_warning": crc_warning,
    }


def pack_powerbank_status(
    slot: int,
    task: int,
    is_loop: int,
    voltage_para: int,
    current_para: int,
    discharge_count: int,
    charge_count: int,
    voltage: float,
    current: float,
    health: int,
    cyclecount: int,
    chip_temperature: int,
    soc: int = 0,
) -> bytes:
    """
    打包单个槽位的完整状态数据（30字节）

    任务状态(5字节): slot, task, is_loop, voltage_para, current_para
    实时数据(25字节): discharge_count(uint16), charge_count(uint16), voltage(double), current(double), health(uint8), cyclecount(uint16), chip_temperature(int8), soc(uint8)
    """
    return struct.pack(
        "<BBBBBHHddBHbB",
        slot,
        task,
        is_loop,
        voltage_para,
        current_para,
        discharge_count,
        charge_count,
        voltage,
        current,
        health,
        cyclecount,
        chip_temperature,
        soc,
    )


def unpack_powerbank_status(data: bytes) -> dict:
    if len(data) < SLOT_SIZE:
        raise ValueError(f"数据长度不足: {len(data)} 字节，需要 {SLOT_SIZE} 字节")

    (
        slot,
        task,
        is_loop,
        voltage_para,
        current_para,
        discharge_count,
        charge_count,
        voltage,
        current,
        health,
        cyclecount,
        chip_temperature,
        soc,
    ) = struct.unpack("<BBBBBHHddBHbB", data[:SLOT_SIZE])

    return {
        "slot": slot,
        "task": task,
        "task_name": TASK_NAMES.get(task, "未知"),
        "is_loop": bool(is_loop),
        "voltage_para": voltage_para,
        "current_para": current_para,
        "discharge_count": discharge_count,
        "charge_count": charge_count,
        "voltage": voltage,
        "current": current,
        "health": health,
        "cyclecount": cyclecount,
        "chip_temperature": chip_temperature,
        "soc": soc,
    }


def build_query_all_request(address: int = ADDR_DEFAULT_CABINET) -> bytes:
    return build_frame(address, CMD_QUERY_ALL)


def build_query_one_request(slot_id: int, address: int = ADDR_DEFAULT_CABINET) -> bytes:
    return build_frame(address, CMD_QUERY_ONE, bytes([slot_id]))


def build_set_task_request(
    slot: int,
    task: int,
    is_loop: int,
    voltage_para: int,
    current_para: int,
    interval: int,
    address: int = ADDR_DEFAULT_CABINET,
) -> bytes:
    """
    构建设置任务请求帧（6字节数据）
    所有参数均使用枚举序号，不使用物理值
    """
    data = struct.pack("<BBBBBB", slot, task, is_loop, voltage_para, current_para, interval)
    return build_frame(address, CMD_SET_TASK, data)


def build_set_task_response(
    status: int, address: int = ADDR_DEFAULT_CABINET
) -> bytes:
    return build_frame(address, CMD_SET_TASK, bytes([status]))


def build_all_status_response(
    powerbanks: list, address: int = ADDR_DEFAULT_CABINET
) -> bytes:
    data = b""
    for pb in powerbanks:
        data += pack_powerbank_status(
            pb["slot"],
            pb["task"],
            pb.get("is_loop", 0),
            pb.get("voltage_para", 0),
            pb.get("current_para", 0),
            pb["discharge_count"],
            pb["charge_count"],
            pb["voltage"],
            pb["current"],
            pb["health"],
            pb["cyclecount"],
            pb["chip_temperature"],
            pb.get("soc", 0),
        )
    return build_frame(address, CMD_QUERY_ALL, data)


def build_one_status_response(
    powerbank: dict, address: int = ADDR_DEFAULT_CABINET
) -> bytes:
    data = pack_powerbank_status(
        powerbank["slot"],
        powerbank["task"],
        powerbank.get("is_loop", 0),
        powerbank.get("voltage_para", 0),
        powerbank.get("current_para", 0),
        powerbank["discharge_count"],
        powerbank["charge_count"],
        powerbank["voltage"],
        powerbank["current"],
        powerbank["health"],
        powerbank["cyclecount"],
        powerbank["chip_temperature"],
        powerbank.get("soc", 0),
    )
    return build_frame(address, CMD_QUERY_ONE, data)


def build_error_response(
    error_code: int, address: int = ADDR_DEFAULT_CABINET
) -> bytes:
    return build_frame(address, RESP_ERROR, bytes([error_code]))


def parse_response(raw: bytes) -> dict:
    frame = parse_frame(raw)
    command = frame["command"]
    data = frame["data"]

    result = {
        "address": frame["address"],
        "command": command,
        "raw_data": data.hex(" "),
        "valid": True,
        "crc_warning": frame.get("crc_warning", False),
    }

    if command == CMD_QUERY_ALL:
        result["type"] = "all_status"
        result["powerbanks"] = []
        for i in range(0, len(data), SLOT_SIZE):
            if i + SLOT_SIZE <= len(data):
                result["powerbanks"].append(unpack_powerbank_status(data[i : i + SLOT_SIZE]))
    elif command == CMD_QUERY_ONE:
        result["type"] = "one_status"
        result["powerbank"] = unpack_powerbank_status(data)
    elif command == CMD_SET_TASK:
        result["type"] = "set_task"
        result["status"] = data[0] if data else 0
        result["success"] = data[0] == 0 if data else False
    elif command == RESP_ERROR:
        result["type"] = "error"
        result["error_code"] = data[0] if data else 0
    else:
        result["type"] = "unknown"

    return result


def find_frames_in_buffer(buffer: bytes) -> list:
    frames = []
    start = 0
    while True:
        start = buffer.find(FRAME_FLAG, start)
        if start == -1:
            break
        end = buffer.find(FRAME_FLAG, start + 1)
        if end == -1:
            break
        if end - start >= 5:
            frames.append(buffer[start : end + 1])
        start = end + 1
    return frames
