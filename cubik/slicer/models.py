from django.db import models
import uuid
import os

def get_upload_path(instance, filename):
    """Генерирует путь для загрузки файлов: media/uploads/uuid_имя_файла"""
    ext = filename.split('.')[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    return os.path.join('uploads', filename)

def get_gcode_path(instance, filename):
    """Путь для G-код файлов"""
    return os.path.join('gcode', f"{instance.uuid}.gcode")

class Model3D(models.Model):
    """Модель для хранения 3D-моделей и результатов слайсинга"""
    
    # UUID для уникальной идентификации
    uuid = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    
    # Основная информация
    name = models.CharField(max_length=255, verbose_name="Название модели")
    description = models.TextField(blank=True, verbose_name="Описание")
    
    # Файлы
    model_file = models.FileField(
        upload_to=get_upload_path,
        verbose_name="3D модель (STL/OBJ/3MF)"
    )
    gcode_file = models.FileField(
        upload_to=get_gcode_path,
        blank=True,
        null=True,
        verbose_name="G-код"
    )
    
    # Параметры печати (сохраняем, чтобы знать, с какими настройками нарезали)
    layer_height = models.FloatField(default=0.2, verbose_name="Высота слоя (мм)")
    infill_density = models.IntegerField(default=20, verbose_name="Заполнение (%)")
    print_speed = models.IntegerField(default=60, verbose_name="Скорость печати (мм/с)")
    
    # Результаты слайсинга
    filament_used_meters = models.FloatField(
        null=True, blank=True, 
        verbose_name="Расход пластика (метры)"
    )
    filament_used_grams = models.FloatField(
        null=True, blank=True,
        verbose_name="Расход пластика (граммы)"
    )
    print_time_seconds = models.IntegerField(
        null=True, blank=True,
        verbose_name="Время печати (секунды)"
    )
    print_cost = models.DecimalField(
        max_digits=10, decimal_places=2,
        null=True, blank=True,
        verbose_name="Стоимость печати (руб)"
    )
    
    # Статус обработки
    STATUS_CHOICES = [
        ('pending', 'Ожидает загрузки'),
        ('uploaded', 'Загружена'),
        ('processing', 'Обрабатывается слайсером'),
        ('completed', 'Готово'),
        ('error', 'Ошибка'),
    ]
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        verbose_name="Статус"
    )
    error_message = models.TextField(blank=True, null=True, verbose_name="Ошибка")
    
    # Временные метки
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Создана")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="Обновлена")
    
    def __str__(self):
        return self.name
    
    def get_print_time_formatted(self):
        """Возвращает время в формате ЧЧ:ММ:СС"""
        if not self.print_time_seconds:
            return "—"
        hours = self.print_time_seconds // 3600
        minutes = (self.print_time_seconds % 3600) // 60
        seconds = self.print_time_seconds % 60
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"
    
    def get_filament_cost(self, price_per_kg=1000):
        """Рассчитывает стоимость пластика (цена за кг по умолчанию 1000 руб)"""
        if self.filament_used_grams:
            return round((self.filament_used_grams / 1000) * price_per_kg, 2)
        return None