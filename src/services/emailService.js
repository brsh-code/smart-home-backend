const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }
  
  async sendWelcomeEmail(email, username) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Welcome to Smart Home',
      text: `Welcome ${username}! Your smart home account has been created.`
    };
    
    return this.transporter.sendMail(mailOptions);
  }
  
  async sendAlertEmail(email, deviceName, alertType) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: `Smart Home Alert: ${deviceName}`,
      text: `Alert: ${deviceName} triggered ${alertType}`
    };
    
    return this.transporter.sendMail(mailOptions);
  }
}

module.exports = new EmailService();