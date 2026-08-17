"""
充电柜监控系统 - 桌面版入口
使用 pywebview 将 Web 应用封装为桌面应用
"""
import webview
import threading
import time
import os
import sys
import traceback

PORT = 5000


def show_error(title, message):
    """使用 tkinter 显示错误对话框（Windows 自带，无需额外依赖）"""
    try:
        import tkinter as tk
        from tkinter import messagebox
        root = tk.Tk()
        root.withdraw()
        messagebox.showerror(title, message)
        root.destroy()
    except Exception:
        pass


def run_flask():
    """在后台线程运行 Flask 后端"""
    try:
        from serial_bridge import app
        app.run(host='127.0.0.1', port=PORT, debug=False, use_reloader=False)
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Flask 启动失败: {e}")
        if getattr(sys, 'frozen', False):
            show_error('启动失败', f'服务启动失败：{e}\n\n请确认端口 {PORT} 未被占用。')


def wait_for_server(timeout=15):
    """等待 Flask 服务器启动"""
    import urllib.request
    start = time.time()
    while time.time() - start < timeout:
        try:
            urllib.request.urlopen(f'http://127.0.0.1:{PORT}/')
            return True
        except:
            time.sleep(0.1)
    return False


if __name__ == '__main__':
    os.environ['PYWEBVIEW_DISABLE_ASSETS_WARNING'] = '1'

    # 检查 dist 目录是否存在
    base = getattr(sys, '_MEIPASS', os.path.dirname(sys.executable) if getattr(sys, 'frozen', False) else os.path.dirname(os.path.abspath(__file__)))
    dist_path = os.path.join(base, 'dist')
    if not os.path.exists(dist_path):
        show_error('启动失败', '前端资源文件未找到。\n请确认程序完整性。')
        sys.exit(1)

    # 在后台线程启动 Flask
    server_thread = threading.Thread(target=run_flask, daemon=True)
    server_thread.start()

    # 等待服务器就绪
    if not wait_for_server():
        show_error('启动警告', '服务启动超时，窗口可能需要等待几秒。\n如果长时间未响应，请重新启动程序。')

    # 创建桌面窗口
    webview.create_window(
        title='充电柜监控系统',
        url=f'http://127.0.0.1:{PORT}',
        width=1400,
        height=900,
        min_size=(1200, 700),
        resizable=True,
        text_select=True
    )

    # 启动 WebView
    webview.start(debug=False)
