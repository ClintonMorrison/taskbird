FROM ubuntu:24.04

RUN \
  apt-get update && \
  apt-get install -y software-properties-common && \
  apt-get install -y python3-pip python3-venv python3-dev build-essential pkg-config && \
  apt-get install -y libmysqlclient-dev && \
  apt-get install -y libssl-dev && \
  apt-get install -y nginx

COPY ./nginx.conf /etc/nginx
COPY ./app/ /opt/app

WORKDIR /opt/app

RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip3 install -r ./requirements.txt

CMD ["sh", "./start.sh"]
