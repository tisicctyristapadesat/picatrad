self.addEventListener('push',event=>{let data={title:'LOCK IN',body:'Remember why you started.'};try{data=event.data.json()}catch{}event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'icon.png',badge:'icon.png'}))});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.openWindow('./'))});
