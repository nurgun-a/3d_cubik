from django.contrib import admin
from .models import Model3D

@admin.register(Model3D)
class Model3DAdmin(admin.ModelAdmin):
    list_display = ['name', 'status', 'created_at', 'get_print_time_formatted']
    list_filter = ['status', 'created_at']
    search_fields = ['name', 'uuid']
    readonly_fields = ['uuid', 'created_at', 'updated_at']
    fieldsets = (
        ('Основная информация', {
            'fields': ('uuid', 'name', 'description')
        }),
        ('Файлы', {
            'fields': ('model_file', 'gcode_file')
        }),
        ('Параметры печати', {
            'fields': ('layer_height', 'infill_density', 'print_speed')
        }),
        ('Результаты', {
            'fields': ('filament_used_meters', 'filament_used_grams', 
                      'print_time_seconds', 'print_cost', 'status', 'error_message')
        }),
        ('Временные метки', {
            'fields': ('created_at', 'updated_at')
        }),
    )