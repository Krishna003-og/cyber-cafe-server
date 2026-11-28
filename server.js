import tkinter as tk
import socketio
import threading
import time

SERVER_URL = "https://cyber-cafe-server.onrender.com"
PC_NAME = "Gaming-PC-01"

sio = socketio.Client()

class LockScreenApp:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("CyberCafe Secure Terminal")
        self.root.configure(bg="#0b0f19")

        self.root.attributes("-fullscreen", True)
        self.root.attributes("-topmost", True)
        self.root.protocol("WM_DELETE_WINDOW", lambda: None)

        self.lock_frame = tk.Frame(self.root, bg="#111827", highlightbackground="#1f2937", highlightthickness=1)
        self.lock_frame.place(relx=0.5, rely=0.5, anchor="center", width=460, height=340)

        tk.Label(self.lock_frame, text="⚡ CYBER LOUNGE", font=("Inter", 20, "bold"), fg="#38bdf8", bg="#111827").pack(pady=(35, 10))
        tk.Label(self.lock_frame, text=f"{PC_NAME} is Locked", font=("Inter", 14, "bold"), fg="#f9fafb", bg="#111827").pack(pady=5)
        
        self.status_label = tk.Label(
            self.lock_frame,
            text="Please contact the front desk to add funds\nand unlock this terminal.",
            font=("Inter", 11), fg="#9ca3af", bg="#111827", justify="center"
        )
        self.status_label.pack(pady=20)

        self.conn_label = tk.Label(self.lock_frame, text="Connecting to cloud server...", font=("Inter", 9), fg="#4ade80", bg="#111827")
        self.conn_label.pack(side="bottom", pady=15)

        self.hud_frame = tk.Frame(self.root, bg="#111827", height=55, highlightbackground="#1f2937", highlightthickness=1)
        self.session_user_label = tk.Label(self.hud_frame, text="User: ", font=("Inter", 11, "bold"), fg="#f9fafb", bg="#111827")
        self.session_user_label.pack(side="left", padx=25)

        self.balance_label = tk.Label(self.hud_frame, text="Balance: $0.00", font=("Inter", 11, "bold"), fg="#4ade80", bg="#111827")
        self.balance_label.pack(side="right", padx=25)

    def unlock_pc(self, username, balance):
        self.lock_frame.place_forget()
        self.root.attributes("-fullscreen", False)
        self.root.attributes("-topmost", False)
        self.session_user_label.config(text=f"Active User: {username}")
        self.balance_label.config(text=f"Balance: ${balance:.2f}")
        self.hud_frame.pack(fill="x", side="top")

    def show_lock_screen(self, reason="Locked"):
        self.hud_frame.pack_forget()
        self.root.attributes("-fullscreen", True)
        self.root.attributes("-topmost", True)
        self.status_label.config(text=reason)
        self.lock_frame.place(relx=0.5, rely=0.5, anchor="center", width=460, height=340)

app = LockScreenApp()

@sio.event
def connect():
    app.conn_label.config(text="● Connected to Server", fg="#4ade80")
    print("Connected! Registering PC...")
    sio.emit("register_pc", {"pcName": PC_NAME})

@sio.event
def disconnect():
    app.conn_label.config(text="● Disconnected (Reconnecting...)", fg="#f87171")

@sio.on("unlock_pc")
def on_unlock(data):
    app.unlock_pc(data["username"], data["balance"])

@sio.on("balance_tick")
def on_tick(data):
    app.balance_label.config(text=f"Balance: ${data['balance']:.2f}")

@sio.on("lock_pc")
def on_lock(data):
    app.show_lock_screen(data.get("reason", "Locked"))

def start_socket():
    while True:
        try:
            print(f"Connecting to {SERVER_URL}...")
            sio.connect(SERVER_URL, transports=['websocket', 'polling'])
            sio.wait()
        except Exception as e:
            print(f"Connection error: {e}")
            time.sleep(5)

threading.Thread(target=start_socket, daemon=True).start()
app.root.mainloop()
