from django.urls import path
from . import views

app_name = 'slicer'

urlpatterns = [
    path('', views.index, name='index'),
    path('upload/', views.upload_model, name='upload'),
    path('model/<uuid:uuid>/', views.model_detail, name='model_detail'),
    path('model/<uuid:uuid>/slice/', views.slice_model, name='slice_model'),
    path('model/<uuid:uuid>/download/', views.download_gcode, name='download_gcode'),
    path('api/model/<uuid:uuid>/', views.get_model_data, name='api_model_data'),
]