import requests
import json

BACKEND = "http://127.0.0.1:8000"
TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJtaW5odHUiLCJpc190ZWFjaGVyIjp0cnVlLCJleHAiOjE3NjA2MzU0MzN9.LjNF2b9Pq1Dtl15NXVrp7dE7eWD0U6ozmW2dnNXABaY"  # set a teacher token here

def run(file_path, col_user_id=None, col_ten_dem=None, col_ten=None, class_id=None):
    url = f"{BACKEND}/api/v1/users/bulk-upload"
    headers = {"Authorization": f"Bearer {TOKEN}"}
    files = {"file": open(file_path, "rb")}
    data = {}
    if col_user_id: data['col_user_id'] = col_user_id
    if col_ten_dem: data['col_ten_dem'] = col_ten_dem
    if col_ten: data['col_ten'] = col_ten
    if class_id: data['class_id'] = class_id

    r = requests.post(url, headers=headers, files=files, data=data)
    print('status', r.status_code)
    try:
        j = r.json()
    except Exception as e:
        print('failed to parse json:', e)
        print(r.text)
        return
    print(json.dumps(j, indent=2, ensure_ascii=False))

if __name__ == '__main__':
    import sys
    if len(sys.argv) < 2:
        print('Usage: python test_bulk_upload.py PATH_TO_XLSX')
        sys.exit(1)
    run(sys.argv[1], col_user_id='Mã sinh viên', col_ten_dem='Họ đệm', col_ten='Tên', class_id='testclass1')
