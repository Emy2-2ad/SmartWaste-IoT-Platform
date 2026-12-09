import subprocess
import sys
import time
import signal

processes = []

def stop_processes(signum=None, frame=None):
    print("\nArrêt des processus SmartWaste...", flush=True)

    for process in processes:
        if process.poll() is None:
            process.terminate()

    for process in processes:
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()

def main():
    signal.signal(signal.SIGTERM, stop_processes)
    signal.signal(signal.SIGINT, stop_processes)

    print("Démarrage du Consumer...", flush=True)
    processes.append(
        subprocess.Popen([sys.executable, "-u", "consumer.py"])
    )

    print("Démarrage du pont MQTT...", flush=True)
    processes.append(
        subprocess.Popen([sys.executable, "-u", "iot_bridge.py"])
    )

    try:
        while True:
            for process in processes:
                code = process.poll()

                if code is not None:
                    print(
                        f"Un processus s'est arrêté (code {code}).",
                        flush=True
                    )
                    stop_processes()
                    return code if code != 0 else 1

            time.sleep(1)

    except KeyboardInterrupt:
        stop_processes()
        return 0

if __name__ == "__main__":
    sys.exit(main())
