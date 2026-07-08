import subprocess
import os
import json
import re
from django.shortcuts import render, redirect, get_object_or_404
from django.conf import settings
from django.http import JsonResponse, FileResponse
from django.core.files.base import ContentFile
from .models import Model3D
from .forms import ModelUploadForm

def index(request):
    """Главная страница со списком моделей"""
    models = Model3D.objects.all().order_by('-created_at')
    return render(request, 'slicer/index.html', {'models': models})

def upload_model(request):
    """Загрузка новой 3D модели"""
    if request.method == 'POST':
        form = ModelUploadForm(request.POST, request.FILES)
        if form.is_valid():
            model = form.save(commit=False)
            model.status = 'uploaded'
            model.save()
            
            # Запускаем слайсер в фоновом режиме (в реальном проекте лучше через Celery)
            # Пока просто перенаправляем на страницу модели
            return redirect('model_detail', uuid=model.uuid)
    else:
        form = ModelUploadForm()
    
    return render(request, 'slicer/upload.html', {'form': form})

def model_detail(request, uuid):
    """Детальная страница модели"""
    model = get_object_or_404(Model3D, uuid=uuid)
    return render(request, 'slicer/detail.html', {'model': model})

def slice_model(request, uuid):
    """Запуск слайсинга для модели"""
    model = get_object_or_404(Model3D, uuid=uuid)
    
    if request.method == 'POST':
        try:
            # Обновляем статус
            model.status = 'processing'
            model.save()
            
            # Пути к файлам
            model_path = model.model_file.path
            gcode_dir = os.path.join(settings.MEDIA_ROOT, 'gcode')
            os.makedirs(gcode_dir, exist_ok=True)
            gcode_path = os.path.join(gcode_dir, f"{model.uuid}.gcode")
            
            # Команда для Orca Slicer (CLI режим)
            # !!! ВАЖНО: проверьте путь к orcaslicer на вашей системе
            orca_path = '/snap/bin/orcaslicer'  # для Snap установки
            
            # Проверяем, существует ли orcaslicer
            if not os.path.exists(orca_path):
                # пробуем найти в системе
                import shutil
                orca_path = shutil.which('orcaslicer')
                if not orca_path:
                    raise Exception("Orca Slicer не найден в системе!")
            
            # Формируем команду
            cmd = [
                orca_path,
                '--export-gcode',
                '--slice',
                '--load', '/path/to/printer_config.json',  # Замените на ваш файл конфигурации принтера
                '--print', f"layer_height={model.layer_height},infill_density={model.infill_density},print_speed={model.print_speed}",
                '--output', gcode_path,
                model_path
            ]
            
            # Выполняем команду
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            
            if result.returncode != 0:
                raise Exception(f"Ошибка слайсера: {result.stderr}")
            
            # Парсим G-code для получения статистики
            print_time, filament_meters, filament_grams = parse_gcode_stats(gcode_path)
            
            # Сохраняем результаты
            model.gcode_file = f'gcode/{model.uuid}.gcode'
            model.print_time_seconds = print_time
            model.filament_used_meters = filament_meters
            model.filament_used_grams = filament_grams
            model.print_cost = model.get_filament_cost(price_per_kg=1000)  # 1000 руб/кг
            model.status = 'completed'
            model.save()
            
            return JsonResponse({'status': 'success', 'message': 'Модель успешно обработана!'})
            
        except Exception as e:
            model.status = 'error'
            model.error_message = str(e)
            model.save()
            return JsonResponse({'status': 'error', 'message': str(e)}, status=500)
    
    return JsonResponse({'status': 'error', 'message': 'Метод не разрешен'}, status=405)

def parse_gcode_stats(gcode_path):
    """Парсит G-code файл и извлекает время печати и расход пластика"""
    print_time = None
    filament_meters = None
    filament_grams = None
    
    try:
        with open(gcode_path, 'r') as f:
            content = f.read(10000)  # Читаем только начало файла (там метаданные)
            
            # Ищем время печати
            time_match = re.search(r'; estimated printing time \(normal mode\) = ([\d.]+)h', content)
            if time_match:
                hours = float(time_match.group(1))
                print_time = int(hours * 3600)
            else:
                # Альтернативный формат
                time_match = re.search(r'; total print time: ([\d.]+)h', content)
                if time_match:
                    hours = float(time_match.group(1))
                    print_time = int(hours * 3600)
            
            # Ищем расход пластика в метрах
            filament_match = re.search(r'; filament used \(mm\): ([\d.]+)', content)
            if filament_match:
                filament_meters = float(filament_match.group(1)) / 1000  # переводим мм в метры
            
            # Ищем расход пластика в граммах
            grams_match = re.search(r'; filament used \(g\): ([\d.]+)', content)
            if grams_match:
                filament_grams = float(grams_match.group(1))
            
            # Если не нашли, пробуем другой формат
            if not filament_meters:
                filament_match = re.search(r'; filament used: ([\d.]+)mm', content)
                if filament_match:
                    filament_meters = float(filament_match.group(1)) / 1000
    
    except Exception as e:
        print(f"Ошибка парсинга G-code: {e}")
    
    return print_time, filament_meters, filament_grams

def download_gcode(request, uuid):
    """Скачивание G-кода"""
    model = get_object_or_404(Model3D, uuid=uuid)
    if model.gcode_file:
        return FileResponse(model.gcode_file, as_attachment=True, filename=f"{model.name}.gcode")
    return JsonResponse({'error': 'G-код не найден'}, status=404)

def get_model_data(request, uuid):
    """API для получения данных модели в JSON (для фронтенда)"""
    model = get_object_or_404(Model3D, uuid=uuid)
    data = {
        'uuid': str(model.uuid),
        'name': model.name,
        'status': model.status,
        'model_url': model.model_file.url if model.model_file else None,
        'gcode_url': model.gcode_file.url if model.gcode_file else None,
        'print_time': model.get_print_time_formatted(),
        'filament_grams': model.filament_used_grams,
        'print_cost': str(model.print_cost) if model.print_cost else None,
        'error_message': model.error_message,
    }
    return JsonResponse(data)