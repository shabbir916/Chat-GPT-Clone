const { Server } = require("socket.io");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");
const aiService = require("../services/ai.service");
const messageModel = require("../models/message.model");
const { createMemory, queryMemory } = require("../services/vector.service");

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {});

  io.use(async (socket, next) => {
    const { token } = cookie.parse(socket.handshake.headers?.cookie || "");
    console.log("Socket Connection Cookie:", token);

    if (!token) {
      next(new Error("Authentication Error:No token Provided"));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await userModel.findById(decoded.id);
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Authentication Error:Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("ai-message", async (messagePayLoad) => {
      try {
        // Optional but good practice: wrap in try...catch
        console.log("🔥 Full Payload:", messagePayLoad);
        console.log("chat:", messagePayLoad?.chat);
        console.log("content:", messagePayLoad?.content);

        /*
        const message = await messageModel.create({
          chat: messagePayLoad.chat,
          user: socket.user._id,
          content: messagePayLoad.content,
          role: "user",
        });

        const vectors = await aiService.generateVector(messagePayLoad.content);
        console.log("vectors generated:", vectors);
        */
        const [message, vectors] = await Promise.all([
          messageModel.create({
            chat: messagePayLoad.chat,
            user: socket.user._id,
            content: messagePayLoad.content,
            role: "user",
          }),
          aiService.generateVector(messagePayLoad.content),
        ]);

        await createMemory({
          vectors,
          messageId: message._id,
          metadata: {
            chat: messagePayLoad.chat,
            user: socket.user._id,
            text: messagePayLoad.content,
          },
        });

        /*
        const memory = await queryMemory({
          queryVector: vectors,
          limit: 3,
          metadata: {
            user: socket.user._id,
          },
        });

        console.log(memory);

        const chatHistory = (
          await messageModel
            .find({ chat: messagePayLoad.chat })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean()
        ).reverse();
        */

        const [memory, chatHistory] = await Promise.all([
          queryMemory({
            queryVector: vectors,
            limit: 3,
            metadata: {
              user: socket.user._id,
            },
          }),
          messageModel
            .find({ chat: messagePayLoad.chat })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean()
            .reverse(),
        ]);
        
        const stm = chatHistory.map((item) => {
          return { role: item.role, parts: [{ text: item.content }] };
        });

        const ltm = [
          {
            role: "user",
            parts: [
              {
                text: `these are some previous messages from the chat. use them to generate the response
            ${memory.map(ite > item.metadata.text).join("/n")}
            `,
              },
            ],
          },
        ];

        console.log(ltm[0]);
        console.log(stm);

        const response = await aiService.generateResponse([...ltm, ...stm]);

        console.log("AI Service Response:", response);

        // --- FIX: ADD THIS VALIDATION BLOCK ---
        if (
          !response ||
          typeof response !== "string" ||
          response.trim() === ""
        ) {
          console.error(
            "Error: AI service returned an empty or invalid response. Not saving or responding."
          );
          // You can optionally emit an error back to the client
          socket.emit("ai-error", {
            message: "Sorry, the AI failed to generate a response.",
            chat: messagePayLoad.chat,
          });
          return; // Stop execution here to prevent the crash
        }
        // --- END OF FIX ---

        /*
        const responseMessage = await messageModel.create({
          chat: messagePayLoad.chat,
          user: socket.user._id,
          content: response, // Now we are sure 'response' is a valid string
          role: "model",
        });

        const responseVectors = await aiService.generateVector(response);
        */

        socket.emit("ai-response", {
          content: response,
          chat: messagePayLoad.chat,
        });
      } catch (error) {
        console.error("An error occurred in the ai-message handler:", error);
        socket.emit("ai-error", {
          message: "A critical server error occurred.",
          chat: messagePayLoad.chat,
        });
      }

      const [responseMessage, responseVectors] = await Promise.all([
        messageModel.create({
          chat: messagePayLoad.chat,
          user: socket.user._id,
          content: response, // Now we are sure 'response' is a valid string
          role: "model",
        }),

        aiService.generateVector(response),
      ]);

      await createMemory({
        vector: responseVectors,
        messageId: responseMessage._id,
        metadata: {
          chat: messagePayLoad.chat,
          user: socket.user._id,
          text: response,
        },
      });
    });
  });
}

module.exports = initSocketServer;
