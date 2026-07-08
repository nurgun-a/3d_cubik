from django import forms
from .models import Model3D

class ModelUploadForm(forms.ModelForm):
    class Meta:
        model = Model3D
        fields = ['name', 'description', 'model_file', 'layer_height', 'infill_density', 'print_speed']
        widgets = {
            'description': forms.Textarea(attrs={'rows': 4}),
            'layer_height': forms.NumberInput(attrs={'step': 0.01, 'min': 0.05, 'max': 0.4}),
            'infill_density': forms.NumberInput(attrs={'min': 0, 'max': 100}),
            'print_speed': forms.NumberInput(attrs={'min': 20, 'max': 200}),
        }
        labels = {
            'model_file': '3D модель (STL, OBJ, 3MF)',
            'layer_height': 'Высота слоя (мм)',
            'infill_density': 'Заполнение (%)',
            'print_speed': 'Скорость печати (мм/с)',
        }