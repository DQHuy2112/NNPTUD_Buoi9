let express = require('express');
let router = express.Router();
let messageModel = require('../schemas/messages');
let { checkLogin } = require('../utils/authHandler');

// GET /api/v1/messages/ - Lấy tin nhắn cuối cùng của mỗi cuộc trò chuyện
router.get("/", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;

        // Lấy danh sách userId đã từng nhắn tin (cả gửi lẫn nhận)
        let sent = await messageModel.find({ from: currentUserId }).distinct('to');
        let received = await messageModel.find({ to: currentUserId }).distinct('from');

        let partnerIds = [...new Set([...sent.map(id => id.toString()), ...received.map(id => id.from.toString())])];

        let lastMessages = [];
        for (let partnerId of partnerIds) {
            let lastMsg = await messageModel.findOne({
                $or: [
                    { from: currentUserId, to: partnerId },
                    { from: partnerId, to: currentUserId }
                ]
            })
            .sort({ createdAt: -1 })
            .populate('from', 'username fullName avatarUrl')
            .populate('to', 'username fullName avatarUrl');

            if (lastMsg) {
                lastMessages.push(lastMsg);
            }
        }

        // Sắp xếp tin nhắn mới nhất lên đầu
        lastMessages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.send(lastMessages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// GET /api/v1/messages/:userId - Lấy toàn bộ tin nhắn giữa user hiện tại và userId
router.get("/:userId", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let partnerId = req.params.userId;

        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: partnerId },
                { from: partnerId, to: currentUserId }
            ]
        })
        .sort({ createdAt: 1 })
        .populate('from', 'username fullName avatarUrl')
        .populate('to', 'username fullName avatarUrl');

        res.send(messages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// POST /api/v1/messages/ - Gửi tin nhắn
router.post("/", checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let { to, text, type } = req.body;

        if (!to || !text || !type) {
            return res.status(400).send({ message: "Thiếu thông tin: to, text, type là bắt buộc" });
        }

        if (!['text', 'file'].includes(type)) {
            return res.status(400).send({ message: "type phải là 'text' hoặc 'file'" });
        }

        let newMessage = await messageModel.create({
            from: currentUserId,
            to: to,
            messageContent: {
                type: type,
                text: text
            }
        });

        let populated = await messageModel.findById(newMessage._id)
            .populate('from', 'username fullName avatarUrl')
            .populate('to', 'username fullName avatarUrl');

        res.status(201).send(populated);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

module.exports = router;
