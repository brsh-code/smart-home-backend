class NotificationService {
  async sendPushNotification(userId, title, message) {
    console.log(`Push to ${userId}: ${title} - ${message}`);
  }
  
  async sendEmailNotification(email, subject, body) {
    console.log(`Email to ${email}: ${subject}`);
  }
  
  async sendAlert(userId, deviceName, alertType) {
    const title = `Device Alert: ${deviceName}`;
    const message = `${deviceName} triggered ${alertType} alert`;
    
    await this.sendPushNotification(userId, title, message);
  }
}

module.exports = new NotificationService();