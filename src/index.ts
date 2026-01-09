import express from 'express';
import mqtt, { MqttClient } from 'mqtt';
import { createServer } from 'http';
import { Server as WebSocketServer } from 'socket.io';

const app = express();
app.use(express.json());

const port = 3000;

// Topics
const statusTopic = '/mainControl/status';
const commandTopic = '/mainControl/commands';

// MQTT broker configuration
var brokerUrl: string;
if (process.argv[2] === 'local') {
  console.log('Starting in LOCAL mode');
  brokerUrl = 'mqtt://172.20.10.14:1884'; 
} else if (process.argv[2] === 'public') {
  console.log('Starting in PUBLIC mode');
  brokerUrl = 'mqtt://test.mosquitto.org:1883'; 
} else if (process.argv[2] === undefined) {
  console.log('Starting in DEFAULT mode (LOCAL)');
  brokerUrl = 'mqtt://172.20.10.14:1884'; 
} else {
  console.log('Unknown mode. Use "local" or "public".');
  process.exit(1);
}

const client: MqttClient = mqtt.connect(brokerUrl);

// Wrap Express app with HTTP server
const httpServer = createServer(app);

// Attach Socket.io to the HTTP server
const io = new WebSocketServer(httpServer, {
  cors: { origin: "*" }
});

// Connect to the MQTT broker
client.on('connect', () => {
  console.log('Connected to MQTT broker');

  // Subscribe to a status topic
  client.subscribe(statusTopic, (err) => {
    if (!err) {
      console.log('Subscribed to ' + statusTopic);
    } else {
      console.error('Subscription error:', err);
    }
  });
});

client.on('message', (topic: string, message: Buffer) => {
  const payload = message.toString();
  console.log(`Received message on ${topic}: ${payload} on topic ${topic}`);
  
  // Broadcast the message to all connected WebSocket clients
  io.emit('status', { topic, payload });
});

app.post('/rgb', (req, res) => {
  const { r, g, b } = req.body;
  
  console.log("Received RGB Message");

  if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number') {
    return res.status(400).send('Invalid RGB values');
  }

  const rgbMessage = JSON.stringify({ r, g, b });
  client.publish(commandTopic, rgbMessage, { qos: 1 }, (err) => {
    if (err) {
      res.status(500).send('Failed to publish RGB message');
    } else {
      res.send('RGB sent: ' + rgbMessage);
    }
  });
});

// Start the Express server
httpServer.listen(port, () => {
  console.log(`Express server listening at http://localhost:${port}`);
});