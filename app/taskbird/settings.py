import os
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SECRET_KEY = os.getenv('TASKBIRD_SECRET_KEY')
DEBUG = os.getenv('TASKBIRD_DEBUG') == '1'
ADMINS = ((os.getenv('TASKBIRD_ADMIN_NAME'), os.getenv('TASKBIRD_ADMIN_EMAIL')),)
SERVER_EMAIL = os.getenv('TASKBIRD_ADMIN_EMAIL')
PROJECT_PATH = os.path.realpath(os.path.dirname(__file__))

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [os.path.join(BASE_DIR, 'templates')]
        ,
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

LOGIN_URL = '/login'
LOGIN_REDIRECT_URL = '/login'
ALLOWED_HOSTS = [os.getenv('TASKBIRD_HOST')]
# HTTPS is terminated before requests reach Django, so the origin has to be trusted
# explicitly for POST forms (such as login) to pass the CSRF origin check.
CSRF_TRUSTED_ORIGINS = ['https://%s' % os.getenv('TASKBIRD_HOST')]
INSTALLED_APPS = (
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'tastypie',
    'social_django',
    'taskbird.apps.TaskbirdConfig'
)

MIDDLEWARE = (
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
)
ROOT_URLCONF = 'taskbird.urls'
WSGI_APPLICATION = 'taskbird.wsgi.application'
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'HOST': os.getenv('TASKBIRD_DATABASE_HOST'),
        'NAME': os.getenv('TASKBIRD_DATABASE_NAME'),
        'USER': os.getenv('TASKBIRD_DATABASE_USER'),
        'PASSWORD': os.getenv('TASKBIRD_DATABASE_PASSWORD'),
        'OPTIONS': {
          'autocommit': True
        },
        # The taskbird app has no migrations, so tests create the tables directly
        'TEST': {
            'MIGRATE': False
        }
    }
}
# By default Django only logs to the console when DEBUG is on
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {'class': 'logging.StreamHandler'},
    },
    'loggers': {
        'django': {'handlers': ['console'], 'level': 'INFO'},
    },
}
# Existing tables use 32-bit integer primary keys
DEFAULT_AUTO_FIELD = 'django.db.models.AutoField'
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True
PROJECT_DIR=os.path.dirname(__file__)

# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/1.11/howto/static-files/

STATIC_URL = '/static/'
STATIC_ROOT = ''
BASE_STATIC_PATH = os.path.join(BASE_DIR, "static")
STATICFILES_DIRS = [
    BASE_STATIC_PATH,
]

SOCIAL_AUTH_URL_NAMESPACE = 'social'

SOCIAL_AUTH_GOOGLE_OAUTH2_KEY = os.getenv('TASKBIRD_GOOGLE_OAUTH_KEY')
SOCIAL_AUTH_GOOGLE_OAUTH2_SECRET = os.getenv('TASKBIRD_GOOGLE_OAUTH_SECRET')
AUTHENTICATION_BACKENDS = (
    'social_core.backends.open_id.OpenIdAuth',
    'social_core.backends.google.GoogleOAuth2',
    'social_core.backends.google.GoogleOAuth',
    'social_core.backends.twitter.TwitterOAuth',
    'django.contrib.auth.backends.ModelBackend'
)
