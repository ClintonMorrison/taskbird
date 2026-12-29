from taskbird import views
from django.urls import include, re_path

from taskbird.api import TaskResource, UserResource, UserSettingsResource, ProjectResource

from tastypie.api import Api

v1_api = Api(api_name='v1')
v1_api.register(TaskResource())
v1_api.register(UserResource())
v1_api.register(UserSettingsResource())
v1_api.register(ProjectResource())


urlpatterns = [
    re_path('^', include('social_django.urls', namespace="social")),
    re_path('^$', views.siteIndex, name='siteIndex'),
    re_path('^features/?$', views.siteFeatures, name='siteFeatures'),
    re_path('^about/?$', views.siteAbout, name='siteAbout'),
    re_path('^contact/?$', views.siteContact, name='siteContact'),
    re_path('^login/?$', views.login, name='login'),
    re_path('^logout/?$', views.logout, name='logout'),
    re_path('^app/?$', views.appIndex, name='appIndex'),
    re_path('^api/?', include(v1_api.urls))
]

