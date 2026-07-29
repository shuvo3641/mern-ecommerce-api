import nodemailer from 'nodemailer'
import dotenv from 'dotenv'

dotenv.config()


const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    family: 4,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
    }
})


// Send OTP Email
export const sendOtpMail = async (receiver, subject, text, html)=>{
    try{
        await transporter.sendMail({
            from: process.env.SMTP_USER,
            to: receiver,
            subject,
            text,
            html
        })
    }catch(error){
        // console.error('Email Send Error: ', error)

        console.error("Message:", error.message);
        console.error("Code:", error.code);
        console.error("Command:", error.command);
        console.error("Response:", error.response);
        console.error("Response Code:", error.responseCode);
        console.error("Address:", error.address);
        console.error("Port:", error.port);
        console.error("Syscall:", error.syscall);
        console.error("Errno:", error.errno);
        console.error("Stack:", error.stack);
    }
}


// Send Email
export const sendMail = async (receiver, subject, text='', html)=>{
    try{
        await transporter.sendMail({
            from: process.env.SMTP_USER,
            to: receiver,
            subject,
            text,
            html
        })
    }catch(error){
        console.error('Email Send Error: ', error)
    }
}