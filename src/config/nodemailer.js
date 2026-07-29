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
        console.error('Email Send Error: ', error)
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