import tkinter as tk
import socketio
import threading
import time

SERVER_URL = "https://cyber-cafe-server.onrender.com"  # Change to your server URL or localhost:3000 for local testing
COMPUTER_NAME = "COMPUTER-01"

sio = socketio.Client()

class CyberClientApp:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("CyberSphere Client")
        self.root.configure(bg="#050814")

        self.apply_lockdown()

        # ----------------- LOCK SCREEN CONTAINER -----------------
        self.glow_border = tk.Frame(self.root, bg="#00f0ff", padx=2, pady=2)
        self.glow_border.place(relx=0.5, rely=0.5, anchor="center", width=484, height=414)

        self.lock_container = tk.Frame(self.glow_border, bg="#0d1426")
        self.lock_container.pack(fill="both", expand=True)

        tk.Frame(self.lock_container, bg="#00f0ff", height=4).pack(fill="x")

        tk.Label(
            self.lock_container, text="⚡ CYBERSPHERE",
            font=("Segoe UI", 22, "bold"), fg="#00f0ff", bg="#0d1426"
        ).pack(pady=(28, 4))

        status_pill = tk.Frame(self.lock_container, bg="#260b18", highlightbackground="#ff0055", highlightthickness=1, padx=12, pady=3)
        status_pill.pack(pady=4)
        tk.Label(
            status_pill, text=f"● {COMPUTER_NAME} LOCKED",
            font=("Consolas", 10, "bold"), fg="#ff0055", bg="#260b18"
        ).pack()

        self.status_msg = tk.Label(
            self.lock_container,
            text="Enter your member username to unlock computer",
            font=("Segoe UI", 10), fg="#94a3b8", bg="#0d1426"
        )
        self.status_msg.pack(pady=(12, 8))

        options_frame = tk.Frame(self.lock_container, bg="#050814", padx=22, pady=18, highlightbackground="#1e293b", highlightthickness=1)
        options_frame.pack(padx=32, pady=6, fill="x")

        tk.Label(
            options_frame, text="MEMBER USERNAME",
            font=("Consolas", 9, "bold"), fg="#00f0ff", bg="#050814"
        ).pack(anchor="w", pady=(0, 6))

        entry_border = tk.Frame(options_frame, bg="#00f0ff", padx=1, pady=1)
        entry_border.pack(fill="x", pady=(0, 14))

        self.member_entry = tk.Entry(
            entry_border, font=("Segoe UI", 12, "bold"),
            bg="#0d1426", fg="#f8fafc", insertbackground="#00f0ff", relief="flat"
        )
        self.member_entry.insert(0, "alex")
        self.member_entry.bind("<Return>", lambda e: self.login_member())
        self.member_entry.pack(fill="x", ipady=7, padx=1, pady=1)

        login_btn = tk.Button(
            options_frame, text="UNLOCK COMPUTER",
            font=("Segoe UI", 10, "bold"), bg="#00f0ff", fg="#050814",
            activebackground="#00ff66", activeforeground="#050814",
            relief="flat", cursor="hand2", command=self.login_member
        )
        login_btn.pack(fill="x", ipady=8)

        self.conn_label = tk.Label(
            self.lock_container, text="● Connecting to Server...",
            font=("Consolas", 9, "bold"), fg="#00ff66", bg="#0d1426"
        )
        self.conn_label.pack(side="bottom", pady=16)

        # ----------------- UNLOCKED STANDARD MINIMIZABLE HUD WINDOW -----------------
        self.hud_window = tk.Toplevel(self.root)
        self.hud_window.title("CyberSphere Session HUD")
        self.hud_window.attributes("-topmost", True)
        self.hud_window.overrideredirect(False)  # Standard window with OS Minimize / Close buttons
        self.hud_window.configure(bg="#0d1426")
        
        screen_width = self.root.winfo_screenwidth()
        self.hud_window.geometry(f"230x280+{screen_width - 250}+40")
        self.hud_window.withdraw()  # Hidden by default until unlocked

        hud_inner = tk.Frame(self.hud_window, bg="#0d1426", padx=12, pady=12)
        hud_inner.pack(fill="both", expand=True)

        self.hud_user_lbl = tk.Label(
            hud_inner, text="USER: -",
            font=("Consolas", 10, "bold"), fg="#f8fafc", bg="#0d1426", anchor="w"
        )
        self.hud_user_lbl.pack(fill="x", pady=(0, 8))

        tk.Label(
            hud_inner, text="TIME REMAINING",
            font=("Consolas", 8), fg="#94a3b8", bg="#0d1426", anchor="w"
        ).pack(fill="x")

        self.hud_time_lbl = tk.Label(
            hud_inner, text="00:00:00",
            font=("Consolas", 14, "bold"), fg="#00ff66", bg="#0d1426", anchor="w"
        )
        self.hud_time_lbl.pack(fill="x", pady=(0, 14))

        food_btn = tk.Button(
            hud_inner, text="🍔 ORDER FOOD",
            font=("Segoe UI", 9, "bold"), bg="#facc15", fg="#050814",
            activebackground="#fde047", relief="flat", cursor="hand2", command=self.open_food_dialog
        )
        food_btn.pack(fill="x", ipady=5, pady=(0, 6))

        help_btn = tk.Button(
            hud_inner, text="⚙️ GET HELP",
            font=("Segoe UI", 9, "bold"), bg="#8b5cf6", fg="#ffffff",
            activebackground="#a78bfa", relief="flat", cursor="hand2", command=self.open_command_dialog
        )
        help_btn.pack(fill="x", ipady=5, pady=(0, 6))

        end_session_btn = tk.Button(
            hud_inner, text="END SESSION",
            font=("Segoe UI", 9, "bold"), bg="#ff0055", fg="#ffffff",
            activebackground="#ff3377", relief="flat", cursor="hand2", command=self.request_end_session
        )
        end_session_btn.pack(fill="x", ipady=5)

    def apply_lockdown(self):
        self.root.attributes("-fullscreen", True)
        self.root.attributes("-topmost", True)
        self.root.overrideredirect(True)
        self.root.protocol("WM_DELETE_WINDOW", lambda: None)
        self.root.lift()
        self.root.focus_force()

    def login_member(self):
        username = self.member_entry.get().strip().lower()
        if sio.connected and username:
            sio.emit("client_login", {"username": username})

    def request_end_session(self):
        if sio.connected:
            sio.emit("end_session")

    def show_shoutout_banner(self, message):
        try:
            import winsound
            winsound.MessageBeep(winsound.MB_ICONEXCLAMATION)
        except Exception:
            pass

        self.hud_window.deiconify()
        self.hud_window.lift()

        banner = tk.Toplevel(self.root)
        banner.overrideredirect(True)
        banner.attributes("-topmost", True)
        banner.configure(bg="#ff0055")

        screen_w = self.root.winfo_screenwidth()
        banner.geometry(f"460x64+{(screen_w - 460) // 2}+25")

        inner = tk.Frame(banner, bg="#1a0510", padx=16, pady=10)
        inner.pack(fill="both", expand=True, padx=2, pady=2)

        tk.Label(inner, text=f"⚠️ {message.upper()}", font=("Consolas", 11, "bold"), fg="#ff0055", bg="#1a0510").pack(expand=True)
        banner.after(8000, banner.destroy)

    def open_neon_popup(self, title, prompt, accent_color, event_name, payload_key):
        popup = tk.Toplevel(self.hud_window)
        popup.title(title)
        popup.configure(bg=accent_color)
        popup.attributes("-topmost", True)
        popup.geometry("380x170+140+110")
        popup.resizable(False, False)

        box = tk.Frame(popup, bg="#0d1426", padx=18, pady=15)
        box.pack(fill="both", expand=True, padx=2, pady=2)

        tk.Label(box, text=title.upper(), font=("Consolas", 11, "bold"), fg=accent_color, bg="#0d1426").pack(anchor="w")
        tk.Label(box, text=prompt, font=("Segoe UI", 9), fg="#94a3b8", bg="#0d1426").pack(anchor="w", pady=(2, 10))

        entry = tk.Entry(box, font=("Segoe UI", 11), bg="#050814", fg="#f8fafc", insertbackground=accent_color, relief="flat")
        entry.pack(fill="x", ipady=6, pady=(0, 12))
        entry.focus_set()

        def submit(event=None):
            val = entry.get().strip()
            if val and sio.connected:
                sio.emit(event_name, {payload_key: val})
            popup.destroy()

        entry.bind("<Return>", submit)

        btn_row = tk.Frame(box, bg="#0d1426")
        btn_row.pack(fill="x")

        tk.Button(btn_row, text="SEND", font=("Segoe UI", 9, "bold"), bg=accent_color, fg="#050814", relief="flat", command=submit).pack(side="right", ipadx=10, ipady=4)
        tk.Button(btn_row, text="CANCEL", font=("Segoe UI", 9, "bold"), bg="#1e293b", fg="#94a3b8", relief="flat", command=popup.destroy).pack(side="right", padx=8, ipadx=8, ipady=4)

    def open_food_dialog(self):
        self.open_neon_popup("Food & Drink Order", "Enter snacks or beverages:", "#facc15", "request_food", "item")

    def open_command_dialog(self):
        self.open_neon_popup("Help & Support Request", "Describe what you need assistance with:", "#8b5cf6", "request_command", "action")

    def format_time_left(self, balance):
        # Recalculated for ₹50/hr rate
        total_seconds = int((balance / 50.0) * 3600)
        hours = total_seconds // 3600
        minutes = (total_seconds % 3600) // 60
        seconds = total_seconds % 60
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"

    def unlock_ui(self, operator, balance):
        self.glow_border.place_forget()
        self.root.attributes("-fullscreen", False)
        self.root.attributes("-topmost", False)
        self.root.overrideredirect(False)
        self.root.iconify()

        self.hud_user_lbl.config(text=f"USER: {operator.upper()}")
        self.hud_time_lbl.config(text=f"{self.format_time_left(balance)}")
        self.hud_window.deiconify()

    def update_time_display(self, balance):
        self.hud_time_lbl.config(text=f"{self.format_time_left(balance)}")

    def lock_ui(self, reason="Locked"):
        self.hud_window.withdraw()
        self.root.deiconify()
        self.apply_lockdown()
        self.status_msg.config(text=reason, fg="#ff0055")
        self.glow_border.place(relx=0.5, rely=0.5, anchor="center", width=484, height=414)

client_app = CyberClientApp()

@sio.event
def connect():
    client_app.conn_label.config(text="● TELEMETRY LINK ONLINE", fg="#00ff66")
    sio.emit("register_computer", {"computerName": COMPUTER_NAME})

@sio.event
def disconnect():
    client_app.conn_label.config(text="✕ LINK LOST", fg="#ff0055")

@sio.on("directive_unlock")
def on_unlock(data):
    client_app.unlock_ui(data["operator"], data["balance"])

@sio.on("telemetry_tick")
def on_tick(data):
    client_app.update_time_display(data["balance"])

@sio.on("low_time_shoutout")
def on_low_time_shoutout(data):
    client_app.root.after(0, lambda: client_app.show_shoutout_banner(data.get("message", "Only 5 minutes left!")))

@sio.on("directive_lock")
def on_lock(data):
    client_app.lock_ui(data.get("reason", "Locked"))

@sio.on("login_error")
def on_login_error(data):
    client_app.status_msg.config(text=data["message"], fg="#ff0055")

def socket_worker():
    while True:
        try:
            sio.connect(SERVER_URL, transports=['websocket', 'polling'])
            sio.wait()
        except Exception:
            time.sleep(5)

threading.Thread(target=socket_worker, daemon=True).start()
client_app.root.mainloop()
