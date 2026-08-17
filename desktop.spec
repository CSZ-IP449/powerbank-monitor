# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all

# 桌面版打包配置
# 产物：单个 exe 文件，无命令行窗口

datas = [('dist', 'dist'), ('hdlc_protocol.py', '.')]
binaries = []
hiddenimports = []

# libffi DLL（ctypes 依赖）
import sys
import os
libffi_path = os.path.join(os.path.dirname(sys.executable), 'DLLs', 'libffi-8.dll')
if os.path.exists(libffi_path):
    binaries.append((libffi_path, '.'))

# 收集依赖（使用 += 累加，避免覆盖）
tmp_ret = collect_all('flask')
datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]
tmp_ret = collect_all('flask_cors')
datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]
tmp_ret = collect_all('serial')
datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]
tmp_ret = collect_all('webview')
datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]

# pywebview 在 Windows 上依赖 pythonnet（调用 .NET WebView2）
hiddenimports += ['pythonnet', 'clr_loader', 'cffi']
# tkinter 用于启动错误对话框
hiddenimports += ['tkinter', 'tkinter.messagebox']

a = Analysis(
    ['desktop_app.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

# 单文件模式打包（onefile）
exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='充电柜监控',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
