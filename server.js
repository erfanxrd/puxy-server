const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// لیست کاربران آنلاین
const onlineUsers = new Map();
// تاریخچه پیام‌ها (حافظه موقت)
const messageHistory = [];

// صفحه اصلی (برای چک کردن سرور)
app.get('/', (req, res) => {
    res.json({ 
        status: 'online',
        message: 'Puxy Server is running! 🚀',
        users_online: onlineUsers.size
    });
});

// وقتی یه کاربر وصل میشه
io.on('connection', (socket) => {
    console.log('🟢 کاربر جدید متصل شد:', socket.id);

    // ثبت یوزرنیم
    socket.on('register', (username) => {
        onlineUsers.set(username, socket.id);
        console.log(`✅ ${username} وارد شد | کل آنلاین: ${onlineUsers.size}`);
        
        // به خود کاربر میگیم ثبت موفق بود
        socket.emit('registered', { 
            success: true, 
            username: username 
        });
        
        // لیست کاربران آنلاین رو به همه بفرست
        io.emit('users_online', Array.from(onlineUsers.keys()));
    });

    // ارسال پیام
    socket.on('send_message', (data) => {
        console.log(`📩 پیام از ${data.from} به ${data.to}: ${data.message}`);
        
        // ذخیره در تاریخچه
        const messageData = {
            from: data.from,
            to: data.to,
            message: data.message,
            timestamp: Date.now()
        };
        messageHistory.push(messageData);
        
        // پیام رو به گیرنده بفرست
        const recipientSocketId = onlineUsers.get(data.to);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('receive_message', messageData);
            console.log('✅ پیام ارسال شد');
        } else {
            console.log('❌ کاربر آفلاینه');
            // به فرستنده بگو که کاربر آفلاینه
            socket.emit('user_offline', { username: data.to });
        }
    });

    // درخواست لیست کاربران
    socket.on('get_users', () => {
        socket.emit('users_online', Array.from(onlineUsers.keys()));
    });

    // وقتی کاربر قطع میشه
    socket.on('disconnect', () => {
        // پیدا کردن یوزرنیم و حذفش
        for (let [username, socketId] of onlineUsers.entries()) {
            if (socketId === socket.id) {
                onlineUsers.delete(username);
                console.log(`🔴 ${username} خارج شد | کل آنلاین: ${onlineUsers.size}`);
                
                // بروزرسانی لیست آنلاین‌ها
                io.emit('users_online', Array.from(onlineUsers.keys()));
                break;
            }
        }
    });
});

// شروع سرور
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════╗
║   🚀 Puxy Server Started!         ║
║   📡 Port: ${PORT}                    ║
║   🌐 Ready for connections        ║
╚═══════════════════════════════════╝
    `);
});
